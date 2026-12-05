/** Agent action: one website order, with where it stands against the shopper's return window. */
public without sharing class FF_GetOrderStatus {
    @InvocableMethod(label='Get Order Status' description='Finds one of the signed-in shopper\'s website orders and says whether it is still inside their return and exchange window.')
    public static List<Response> run(List<Request> requests) {
        List<Response> out = new List<Response>();
        for (Request req : requests) {
            Long startedAt = System.currentTimeMillis();
            Response r = new Response();
            r.found = false;
            try {
                FF_CustomerHistory.Profile p = FF_CustomerHistory.load(req.customerId, req.profileMode);
                r.firstName = p.firstName();
                FF_CustomerHistory.Purchase o = FF_CustomerHistory.findWebOrder(p, req.orderOrProduct);
                if (o == null) {
                    r.summary = 'No website orders on file for this shopper.';
                } else {
                    r.found = true;
                    r.orderId = o.id;
                    r.productName = o.productName;
                    r.sku = o.sku;
                    r.size = o.size;
                    r.status = o.status;
                    r.orderDate = FF_CustomerHistory.pretty(o.purchaseDate);
                    r.deliveredDate = FF_CustomerHistory.pretty(o.deliveredDate);
                    r.loyaltyTier = p.tier();
                    r.returnWindowDays = FF_CustomerHistory.returnWindowDays(p.tier());
                    r.daysSinceDelivery = o.deliveredDate == null ? 0 : o.deliveredDate.daysBetween(Date.today());
                    r.daysLeftInWindow = Math.max(0, r.returnWindowDays - r.daysSinceDelivery);
                    r.withinReturnWindow = !o.returned && o.deliveredDate != null && r.daysSinceDelivery <= r.returnWindowDays;
                    r.summary = 'Order ' + o.id + ': ' + o.productName + (String.isBlank(o.size) ? '' : ' size ' + o.size) + ', ' + o.status +
                        (o.deliveredDate == null ? '' : ' on ' + r.deliveredDate + ' (' + r.daysSinceDelivery + ' days ago)') + '. ' +
                        p.tier() + ' members have ' + r.returnWindowDays + ' days from delivery. ' +
                        (o.returned ? 'This order was already returned.' : o.deliveredDate == null
                            ? 'It has not been delivered yet, so the return window has not started.' : r.withinReturnWindow
                            ? 'Inside the window, with ' + r.daysLeftInWindow + ' days left.'
                            : 'Outside the window by ' + (r.daysSinceDelivery - r.returnWindowDays) + ' days.');
                    r.dataSource = p.source;
                }
            } catch (FF_CustomerHistory.FFException e) {
                r.summary = e.getMessage();
            }
            FF_Turn.log(req.turnKey, 'get_order_status', startedAt, r);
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
        @InvocableVariable(description='An order id such as WEB-50010, or the shopper\'s own words for the product such as "trail runners". Leave empty for the most recent order.')
        public String orderOrProduct;
    }
    public class Response {
        @InvocableVariable(description='True when an order was found.')
        public Boolean found;
        @InvocableVariable(description='The shopper\'s first name.')
        public String firstName;
        @InvocableVariable(description='The order id.')
        public String orderId;
        @InvocableVariable(description='Product name.')
        public String productName;
        @InvocableVariable(description='Product SKU.')
        public String sku;
        @InvocableVariable(description='Size ordered.')
        public String size;
        @InvocableVariable(description='Order status.')
        public String status;
        @InvocableVariable(description='Date ordered.')
        public String orderDate;
        @InvocableVariable(description='Date delivered.')
        public String deliveredDate;
        @InvocableVariable(description='Shopper\'s loyalty tier.')
        public String loyaltyTier;
        @InvocableVariable(description='Days this shopper has to return or exchange, from delivery.')
        public Integer returnWindowDays;
        @InvocableVariable(description='Days since the order was delivered.')
        public Integer daysSinceDelivery;
        @InvocableVariable(description='Days left in the return window, zero when it has passed.')
        public Integer daysLeftInWindow;
        @InvocableVariable(description='True when the order can still be returned or exchanged.')
        public Boolean withinReturnWindow;
        @InvocableVariable(description='A plain-language summary of the order and its return window.')
        public String summary;
        @InvocableVariable(description='Where this data came from.')
        public String dataSource;
    }
}