/**
 * Agent action: places an order for the signed-in shopper as a website order record.
 *
 * Everything is checked again here, so the order does not depend on the agent having reviewed it
 * properly. No payment is taken: this is a demo store. Asking twice for the same item within a few
 * minutes returns the order that already exists instead of placing a second one.
 */
public without sharing class FF_PlaceOrder {
    private static final Integer FIRST_NUMBER = 90001;

    @InvocableMethod(label='Place Order' description='Places an order for the signed-in shopper after they have confirmed it. Creates a website order record. No payment is taken.')
    public static List<Response> run(List<Request> requests) {
        List<Response> out = new List<Response>();
        for (Request req : requests) {
            Long startedAt = System.currentTimeMillis();
            Response r = new Response();
            r.placed = false;
            r.pendingSku = '';
            try {
                FF_CustomerHistory.Profile p = FF_CustomerHistory.load(req.customerId, req.profileMode);
                FF_Shop.Line line = FF_Shop.check(p, req.sku, req.size, req.quantity);
                if (String.isBlank(req.sku) || line.product == null || line.product.sku != req.sku.trim()) {
                    r.message = 'No order has been reviewed yet, so nothing was placed.';
                } else if (!line.valid || line.sizeBasis == 'history' || line.sizeBasis == 'general') {
                    // A shoe must arrive here with its size already settled in the review.
                    r.message = line.valid ? 'A size is needed before the order can be placed.' : line.problem;
                } else {
                    r = place(p, line, r, false);
                }
            } catch (FF_CustomerHistory.FFException e) {
                r.message = e.getMessage();
            }
            FF_Turn.log(req.turnKey, 'place_order', startedAt, r);
            out.add(r);
        }
        return out;
    }

    /**
     * Creates the order for a checked line. Used by this action in chat and by the storefront's
     * product page (FF_Checkout), which share one run of order numbers.
     */
    public static Response place(FF_CustomerHistory.Profile p, FF_Shop.Line line, Response r, Boolean onWebsite) {
        Contact c = p.contact;
        Datetime recent = Datetime.now().addMinutes(-3);
        Boolean byAgent = !onWebsite;
        List<Web_Order__c> same = [
            SELECT Order_Id__c, Quantity__c
            FROM Web_Order__c
            WHERE Created_By_Agent__c = :byAgent AND Placed_On_Website__c = :onWebsite AND Email__c = :c.Email AND SKU__c = :line.product.sku AND Size__c = :line.size AND CreatedDate > :recent
            ORDER BY CreatedDate DESC LIMIT 1
        ];
        Boolean isNew = same.isEmpty() || same[0].Quantity__c != line.quantity;
        String orderId;
        if (!isNew) {
            orderId = same[0].Order_Id__c;
        } else {
            List<Web_Order__c> last = [SELECT Order_Id__c FROM Web_Order__c WHERE Created_By_Agent__c = TRUE OR Placed_On_Website__c = TRUE ORDER BY Order_Id__c DESC LIMIT 1];
            Integer next = last.isEmpty() ? FIRST_NUMBER : Integer.valueOf(last[0].Order_Id__c.substringAfter('-')) + 1;
            orderId = 'WEB-' + next;
            insert new Web_Order__c(
                Name = orderId,
                Order_Id__c = orderId,
                Order_Date__c = Date.today(),
                Email__c = c.Email,
                First_Name__c = c.FirstName,
                Last_Name__c = c.LastName,
                SKU__c = line.product.sku,
                Product_Name__c = line.product.name,
                Product_Line__c = line.product.line,
                Size__c = line.size,
                Quantity__c = line.quantity,
                Unit_Price__c = line.product.price,
                Status__c = 'Processing',
                Created_By_Agent__c = byAgent,
                Placed_On_Website__c = onWebsite
            );
        }
        r.placed = true;
        r.orderId = orderId;
        r.sku = line.product.sku;
        r.productName = line.product.name;
        r.size = line.size;
        r.quantity = String.valueOf(line.quantity);
        r.total = line.total;
        r.status = 'Processing';
        r.firstName = c.FirstName;
        r.message = 'Order ' + orderId + (isNew ? ' placed' : ' was already placed') + ': ' + FF_Shop.describe(line) + '. Status: processing. ' + FF_Shop.NO_PAYMENT;
        return r;
    }

    public class Request {
        @InvocableVariable(required=true description='The signed-in customer id, for example C-10001.')
        public String customerId;
        @InvocableVariable(description='A one-time key the storefront sets for each message, used to record what this action did. Never taken from the conversation.')
        public String turnKey;
        @InvocableVariable(description='Which data the shopper\'s history is read from: unified (the default) or web_only. Set by the storefront, never taken from the conversation.')
        public String profileMode;
        @InvocableVariable(required=true description='The SKU from Review Order.')
        public String sku;
        @InvocableVariable(description='The size from Review Order. Empty for products without sizes.')
        public String size;
        @InvocableVariable(description='The quantity from Review Order.')
        public String quantity;
    }
    public class Response {
        @InvocableVariable(description='True when the order now exists.')
        public Boolean placed;
        @InvocableVariable(description='The order number, for example WEB-90001.')
        public String orderId;
        @InvocableVariable(description='The shopper\'s first name.')
        public String firstName;
        @InvocableVariable(description='Product SKU.')
        public String sku;
        @InvocableVariable(description='Product name.')
        public String productName;
        @InvocableVariable(description='The size, empty for products without sizes.')
        public String size;
        @InvocableVariable(description='The quantity.')
        public String quantity;
        @InvocableVariable(description='Order total in US dollars.')
        public Decimal total;
        @InvocableVariable(description='Order status.')
        public String status;
        @InvocableVariable(description='Always empty. Clears the order under review once it has been placed.')
        public String pendingSku;
        @InvocableVariable(description='What happened, in plain language. When placed is false this says why.')
        public String message;
    }
}