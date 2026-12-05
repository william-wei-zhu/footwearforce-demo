/** Agent action: the size this shopper should take in a product, with the purchases that back it up. */
public without sharing class FF_GetFitRecommendation {
    @InvocableMethod(label='Get Fit Recommendation' description='Recommends a size for the signed-in shopper in a given product, based on the sizes they kept and returned on the website and in stores.')
    public static List<Response> run(List<Request> requests) {
        List<Response> out = new List<Response>();
        for (Request req : requests) {
            Long startedAt = System.currentTimeMillis();
            Response r = new Response();
            try {
                FF_CustomerHistory.Profile p = FF_CustomerHistory.load(req.customerId, req.profileMode);
                FF_CustomerHistory.Product target = FF_CustomerHistory.findProduct(req.product);
                if (target == null || !target.sized) {
                    r.recommendedSize = '';
                    r.basis = 'general';
                    r.evidence = 'Could not tell which shoe the shopper means. The shoes are Rainline Road, Tidewater Trail and Cedar Mid Hiker.';
                } else {
                    FF_FitAdvisor.Advice a = FF_FitAdvisor.recommend(p, target, req.currentSize);
                    r.productName = target.name;
                    r.sku = target.sku;
                    r.currentSize = String.isBlank(req.currentSize) ? null : req.currentSize.trim();
                    r.recommendedSize = a.recommendedSize;
                    r.basis = a.basis;
                    r.evidence = a.evidence;
                    r.dataSource = p.source;
                }
            } catch (FF_CustomerHistory.FFException e) {
                r.recommendedSize = '';
                r.basis = 'general';
                r.evidence = e.getMessage();
            }
            FF_Turn.log(req.turnKey, 'get_fit_recommendation', startedAt, r);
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
        @InvocableVariable(description='The size the shopper has now in this product, if known, for example 9.')
        public String currentSize;
    }
    public class Response {
        @InvocableVariable(description='The product the advice is for.')
        public String productName;
        @InvocableVariable(description='Product SKU.')
        public String sku;
        @InvocableVariable(description='The size the shopper has now, when known.')
        public String currentSize;
        @InvocableVariable(description='The recommended size, for example 9.5. Empty when there is nothing to go on.')
        public String recommendedSize;
        @InvocableVariable(description='"history" when the shopper\'s own purchases decide the size, "general" when it is only general fit guidance.')
        public String basis;
        @InvocableVariable(description='The purchases and returns behind the recommendation, in plain language.')
        public String evidence;
        @InvocableVariable(description='Where this data came from.')
        public String dataSource;
    }
}