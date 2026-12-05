/**
 * Agent action: checks an order before it is placed and says what it would cost. Writes nothing.
 * When the shopper wants a shoe and gave no size, it proposes the size from their purchase history
 * across the website and the stores.
 */
public without sharing class FF_ReviewOrder {
    @InvocableMethod(label='Review Order' description='Checks a product, size and quantity for the signed-in shopper and returns the order to confirm, with its total. Proposes a size from the shopper\'s purchase history when none is given. Places nothing.')
    public static List<Response> run(List<Request> requests) {
        List<Response> out = new List<Response>();
        for (Request req : requests) {
            Long startedAt = System.currentTimeMillis();
            Response r = new Response();
            r.valid = false;
            r.needsSize = false;
            r.sku = '';
            r.size = '';
            r.quantity = '';
            try {
                FF_CustomerHistory.Profile p = FF_CustomerHistory.load(req.customerId, req.profileMode);
                r.firstName = p.firstName();
                r.dataSource = p.source;
                FF_Shop.Line line = FF_Shop.check(p, req.product, req.size, req.quantity);
                r.needsSize = line.needsSize;
                if (line.product != null) {
                    r.productName = line.product.name;
                }
                if (!line.valid) {
                    r.message = line.problem;
                } else {
                    r.valid = true;
                    r.sku = line.product.sku;
                    r.size = line.size;
                    r.quantity = String.valueOf(line.quantity);
                    r.unitPrice = line.product.price;
                    r.total = line.total;
                    r.sizeBasis = line.sizeBasis;
                    r.evidence = line.evidence;
                    r.message = 'Ready to order: ' + FF_Shop.describe(line) + '. ' +
                        (line.sizeBasis == 'history' ? 'The size comes from the shopper\'s own purchase history. ' : '') +
                        FF_Shop.NO_PAYMENT + ' Nothing has been ordered yet: ask the shopper to confirm.';
                }
            } catch (FF_CustomerHistory.FFException e) {
                r.message = e.getMessage();
            }
            FF_Turn.log(req.turnKey, 'review_order', startedAt, r);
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
        @InvocableVariable(required=true description='The product name, SKU, or the shopper\'s own words for it such as "trail runners".')
        public String product;
        @InvocableVariable(description='The size the shopper asked for, for example 9.5. Leave empty to have their size proposed from their purchase history.')
        public String size;
        @InvocableVariable(description='How many, from 1 to 3. Defaults to 1.')
        public String quantity;
    }
    public class Response {
        @InvocableVariable(description='True when the order can be placed as described.')
        public Boolean valid;
        @InvocableVariable(description='True when the shopper still has to choose a size.')
        public Boolean needsSize;
        @InvocableVariable(description='The shopper\'s first name.')
        public String firstName;
        @InvocableVariable(description='Product SKU. Empty when the order is not valid.')
        public String sku;
        @InvocableVariable(description='Product name.')
        public String productName;
        @InvocableVariable(description='The size, empty for products without sizes.')
        public String size;
        @InvocableVariable(description='The quantity.')
        public String quantity;
        @InvocableVariable(description='Price of one, in US dollars.')
        public Decimal unitPrice;
        @InvocableVariable(description='Order total in US dollars.')
        public Decimal total;
        @InvocableVariable(description='"history" when the size was proposed from the shopper\'s purchases, "general" when from general fit guidance, "chosen" when the shopper named it.')
        public String sizeBasis;
        @InvocableVariable(description='The purchases behind a proposed size, in plain language.')
        public String evidence;
        @InvocableVariable(description='What to tell the shopper, in plain language. When valid is false this says why.')
        public String message;
        @InvocableVariable(description='Where this data came from.')
        public String dataSource;
    }
}