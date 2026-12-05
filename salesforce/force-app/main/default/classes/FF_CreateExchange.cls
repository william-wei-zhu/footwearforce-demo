/**
 * Agent action: sets up a size exchange for a website order.
 *
 * The return policy is enforced here, not left to the agent's wording: an order outside the
 * shopper's window is refused, and the fee and shipping come from the loyalty tier. Asking twice
 * for the same order returns the exchange that already exists instead of making a second one.
 */
public without sharing class FF_CreateExchange {
    public static final Decimal STANDARD_FEE = 7.95;

    @InvocableMethod(label='Create Exchange' description='Creates a size exchange for one of the signed-in shopper\'s website orders, if the order is still inside their return window.')
    public static List<Response> run(List<Request> requests) {
        List<Response> out = new List<Response>();
        for (Request req : requests) {
            Long startedAt = System.currentTimeMillis();
            Response r = new Response();
            r.created = false;
            try {
                FF_CustomerHistory.Profile p = FF_CustomerHistory.load(req.customerId, req.profileMode);
                FF_CustomerHistory.Purchase o = FF_CustomerHistory.findWebOrder(p, req.orderId);
                if (o == null || o.id != req.orderId.trim()) {
                    r.message = 'Order ' + req.orderId + ' does not belong to this shopper.';
                } else if (o.returned) {
                    r.message = 'Order ' + o.id + ' was already returned.';
                } else if (o.deliveredDate == null) {
                    r.message = 'Order ' + o.id + ' has not been delivered yet, so there is nothing to exchange.';
                } else if (String.isBlank(req.newSize) || !Pattern.matches('\\d{1,2}(\\.5)?', req.newSize.trim())) {
                    r.message = 'A new size is needed, for example 9.5.';
                } else {
                    Integer windowDays = FF_CustomerHistory.returnWindowDays(p.tier());
                    Integer daysSince = o.deliveredDate == null ? 0 : o.deliveredDate.daysBetween(Date.today());
                    if (daysSince > windowDays) {
                        r.message = 'Order ' + o.id + ' was delivered ' + daysSince + ' days ago, which is outside the ' + windowDays + '-day window for ' +
                            p.tier() + ' members. No exchange was created.';
                    } else {
                        r = createOrReuse(p, o, req, r);
                    }
                }
            } catch (FF_CustomerHistory.FFException e) {
                r.message = e.getMessage();
            }
            FF_Turn.log(req.turnKey, 'create_exchange', startedAt, r);
            out.add(r);
        }
        return out;
    }

    private static Response createOrReuse(FF_CustomerHistory.Profile p, FF_CustomerHistory.Purchase o, Request req, Response r) {
        Boolean gold = p.tier() == 'Gold';
        List<Exchange_Request__c> existing = [
            SELECT Name, To_Size__c, Fee__c, Shipping__c, Case__r.CaseNumber
            FROM Exchange_Request__c
            WHERE Contact__c = :p.contact.Id AND Order_Id__c = :o.id AND Status__c = 'Created'
            LIMIT 1
        ];
        Exchange_Request__c ex;
        String caseNumber;
        if (!existing.isEmpty()) {
            ex = existing[0];
            caseNumber = ex.Case__r.CaseNumber;
        } else {
            String reason = String.isBlank(req.reason) ? 'Wrong size' : req.reason.abbreviate(120);
            Case c = new Case(
                ContactId = p.contact.Id,
                Origin = 'Web',
                Status = 'New',
                Subject = 'Size exchange: ' + o.productName + ' ' + o.size + ' to ' + req.newSize.trim() + ' (order ' + o.id + ')',
                Description = 'Created by the FootwearForce shopping assistant.\nShopper said: ' + reason
            );
            insert c;
            ex = new Exchange_Request__c(
                Contact__c = p.contact.Id,
                Case__c = c.Id,
                Order_Id__c = o.id,
                SKU__c = o.sku,
                Product_Name__c = o.productName,
                From_Size__c = Decimal.valueOf(o.size),
                To_Size__c = Decimal.valueOf(req.newSize.trim()),
                Shipping__c = gold ? 'Express' : 'Standard',
                Fee__c = gold ? 0 : STANDARD_FEE,
                Status__c = 'Created',
                Reason__c = reason,
                Created_By_Agent__c = true
            );
            insert ex;
            ex = [SELECT Name, To_Size__c, Fee__c, Shipping__c FROM Exchange_Request__c WHERE Id = :ex.Id];
            caseNumber = [SELECT CaseNumber FROM Case WHERE Id = :c.Id].CaseNumber;
        }
        r.created = true;
        r.exchangeNumber = ex.Name;
        r.caseNumber = caseNumber;
        r.fee = ex.Fee__c;
        r.shipping = ex.Shipping__c;
        r.sku = o.sku;
        r.productName = o.productName;
        r.fromSize = o.size;
        r.loyaltyTier = p.tier();
        String toSize = ex.To_Size__c.stripTrailingZeros().toPlainString();
        r.toSize = toSize;
        r.message = 'Exchange ' + ex.Name + (existing.isEmpty() ? ' created' : ' already exists') + ': ' + o.productName + ' size ' + o.size + ' to size ' + toSize + '. ' +
            (ex.Fee__c == 0 ? 'Free for ' + p.tier() + ' members' : 'Fee $' + ex.Fee__c.setScale(2)) + ', ' + ex.Shipping__c.toLowerCase() +
            ' shipping. A prepaid return label goes to the email on file. Case ' + caseNumber + '.';
        return r;
    }

    public class Request {
        @InvocableVariable(required=true description='The signed-in customer id, for example C-10001.')
        public String customerId;
        @InvocableVariable(description='A one-time key the storefront sets for each message, used to record what this action did. Never taken from the conversation.')
        public String turnKey;
        @InvocableVariable(description='Which data the shopper\'s history is read from: unified (the default) or web_only. Set by the storefront, never taken from the conversation.')
        public String profileMode;
        @InvocableVariable(required=true description='The exact website order id from Get Order Status, for example WEB-50010.')
        public String orderId;
        @InvocableVariable(required=true description='The size to exchange to, for example 9.5.')
        public String newSize;
        @InvocableVariable(description='Why the shopper wants the exchange, in their words.')
        public String reason;
    }
    public class Response {
        @InvocableVariable(description='True when an exchange now exists for the order.')
        public Boolean created;
        @InvocableVariable(description='The exchange number, for example EX-00001.')
        public String exchangeNumber;
        @InvocableVariable(description='The support case number.')
        public String caseNumber;
        @InvocableVariable(description='The fee in US dollars. Zero for Gold members.')
        public Decimal fee;
        @InvocableVariable(description='Shipping speed: Express or Standard.')
        public String shipping;
        @InvocableVariable(description='Product SKU.')
        public String sku;
        @InvocableVariable(description='Product name.')
        public String productName;
        @InvocableVariable(description='The size being sent back.')
        public String fromSize;
        @InvocableVariable(description='The size being sent out.')
        public String toSize;
        @InvocableVariable(description='Shopper\'s loyalty tier.')
        public String loyaltyTier;
        @InvocableVariable(description='What happened, in plain language. When created is false this says why.')
        public String message;
    }
}