/** Agent action: who the signed-in shopper is, across the loyalty program, the website and the stores. */
public without sharing class FF_GetCustomerSnapshot {
    @InvocableMethod(label='Get Customer Snapshot' description='Returns the signed-in shopper\'s loyalty tier, return window and purchase history across the website and the stores.')
    public static List<Response> run(List<Request> requests) {
        List<Response> out = new List<Response>();
        for (Request req : requests) {
            Long startedAt = System.currentTimeMillis();
            Response r = new Response();
            try {
                FF_CustomerHistory.Profile p = FF_CustomerHistory.load(req.customerId, req.profileMode);
                r.found = true;
                r.firstName = p.firstName();
                r.loyaltyTier = p.tier();
                r.loyaltyPoints = p.contact.Loyalty_Points__c == null ? 0 : p.contact.Loyalty_Points__c.intValue();
                r.returnWindowDays = FF_CustomerHistory.returnWindowDays(p.tier());
                r.websiteOrders = p.webCount;
                r.storePurchases = p.storeCount;
                r.returns = p.returnCount;
                r.lifetimeSpend = p.lifetimeSpend;
                List<String> lines = new List<String>();
                for (FF_CustomerHistory.Purchase x : p.purchases) {
                    lines.add(FF_CustomerHistory.pretty(x.purchaseDate) + ': ' + x.productName + (String.isBlank(x.size) ? '' : ' size ' + x.size) +
                        ', ' + (x.channel == 'Store' ? x.storeCity + ' store' : 'website order ' + x.id) + (x.returned ? ', returned (' + x.returnReason + ')' : ''));
                }
                r.history = String.join(lines, '\n');
                r.dataSource = p.source;
            } catch (FF_CustomerHistory.FFException e) {
                r.found = false;
                r.history = e.getMessage();
            }
            FF_Turn.log(req.turnKey, 'get_customer_snapshot', startedAt, r);
            out.add(r);
        }
        return out;
    }

    public class Request {
        @InvocableVariable(required=true description='The signed-in customer id, for example C-10001.')
        public String customerId;
        @InvocableVariable(description='A one-time key the storefront sets for each message, used to record what this action did. Never taken from the conversation.')
        public String turnKey;
        @InvocableVariable(description='Which data the shopper\'s history is read from: unified (the default) or web_only. Set by the storefront, never taken from the conversation.')
        public String profileMode;
    }
    public class Response {
        @InvocableVariable(description='True when the customer was found.')
        public Boolean found;
        @InvocableVariable(description='The shopper\'s first name.')
        public String firstName;
        @InvocableVariable(description='Loyalty tier: Bronze, Silver or Gold.')
        public String loyaltyTier;
        @InvocableVariable(description='Loyalty points balance.')
        public Integer loyaltyPoints;
        @InvocableVariable(description='Days the shopper has to return or exchange, counted from delivery.')
        public Integer returnWindowDays;
        @InvocableVariable(description='Number of website orders.')
        public Integer websiteOrders;
        @InvocableVariable(description='Number of store purchases matched to this shopper.')
        public Integer storePurchases;
        @InvocableVariable(description='Number of returns.')
        public Integer returns;
        @InvocableVariable(description='Total spent on items the shopper kept, in US dollars.')
        public Decimal lifetimeSpend;
        @InvocableVariable(description='Every purchase, newest first, one per line.')
        public String history;
        @InvocableVariable(description='Where this data came from.')
        public String dataSource;
    }
}