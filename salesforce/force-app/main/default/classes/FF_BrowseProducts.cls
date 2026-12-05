/** Agent action: what the store sells, for a shopper who wants to buy something. */
public without sharing class FF_BrowseProducts {
    @InvocableMethod(label='Browse Products' description='Lists the products FootwearForce sells, with prices. Pass the shopper\'s words to narrow it to one product or to shoes only.')
    public static List<Response> run(List<Request> requests) {
        List<Response> out = new List<Response>();
        for (Request req : requests) {
            Long startedAt = System.currentTimeMillis();
            Response r = new Response();
            String words = String.isBlank(req.words) ? '' : req.words.toLowerCase();
            FF_CustomerHistory.Product match = FF_CustomerHistory.findProduct(words);
            Boolean shoesOnly = match == null && (words.contains('shoe') || words.contains('boot') || words.contains('runn') || words.contains('hik'));
            List<String> skus = new List<String>();
            List<String> lines = new List<String>();
            for (FF_CustomerHistory.Product pr : FF_CustomerHistory.CATALOG.values()) {
                if ((match != null && pr.sku != match.sku) || (shoesOnly && !pr.sized)) {
                    continue;
                }
                skus.add(pr.sku);
                lines.add(pr.name + ' (' + pr.line.toLowerCase() + (pr.waterproof ? ', waterproof' : '') + ', $' + pr.price.setScale(0) + ')');
            }
            r.count = skus.size();
            r.skus = String.join(skus, ',');
            r.products = String.join(lines, '; ');
            r.message = 'The store sells: ' + r.products + '.';
            FF_Turn.log(req.turnKey, 'browse_products', startedAt, r);
            out.add(r);
        }
        return out;
    }

    public class Request {
        @InvocableVariable(description='The signed-in customer id, for example C-10001.')
        public String customerId;
        @InvocableVariable(description='A one-time key the storefront sets for each message, used to record what this action did. Never taken from the conversation.')
        public String turnKey;
        @InvocableVariable(description='The shopper\'s own words for what they want, such as "trail shoes". Leave empty for everything.')
        public String words;
    }
    public class Response {
        @InvocableVariable(description='How many products are listed.')
        public Integer count;
        @InvocableVariable(description='The SKUs listed, separated by commas.')
        public String skus;
        @InvocableVariable(description='The products with their type and price.')
        public String products;
        @InvocableVariable(description='The list in plain language.')
        public String message;
    }
}