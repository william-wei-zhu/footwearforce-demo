/**
 * Places an order from the storefront's product page, the same way the assistant does in chat.
 *
 * POST /services/apexrest/ff/checkout with {"customerId", "sku", "size", "quantity"} answers
 * {"placed", "orderId", "sku", "size", "quantity", "total", "status", "message"}. The storefront's
 * server chooses the customer id from its own list, so a visitor cannot name an arbitrary customer.
 * The shopper picks the size on the page, so a shoe without one is refused rather than guessed. The
 * product, size and quantity rules are FF_Shop's, and the order is created by FF_PlaceOrder.place,
 * so both ways of ordering share one run of order numbers. No payment is taken: this is a demo store.
 */
@RestResource(urlMapping='/ff/checkout')
global without sharing class FF_Checkout {
    @HttpPost
    global static void order() {
        RestContext.response.addHeader('Content-Type', 'application/json');
        Map<String, Object> body;
        try {
            body = (Map<String, Object>) JSON.deserializeUntyped(RestContext.request.requestBody.toString());
        } catch (Exception e) {
            body = new Map<String, Object>();
        }
        String customerId = text(body.get('customerId'), 40);
        String sku = text(body.get('sku'), 20);
        String size = text(body.get('size'), 6);
        String quantity = text(body.get('quantity'), 3);

        FF_PlaceOrder.Response r = new FF_PlaceOrder.Response();
        r.placed = false;
        r.pendingSku = '';
        if (String.isBlank(customerId) || String.isBlank(sku)) {
            RestContext.response.statusCode = 400;
            r.message = 'A customer and a product are needed.';
        } else {
            try {
                FF_CustomerHistory.Profile p = FF_CustomerHistory.load(customerId);
                FF_CustomerHistory.Product product = FF_CustomerHistory.CATALOG.get(sku);
                if (product == null) {
                    r.message = 'That product is not sold here.';
                } else if (product.sized && String.isBlank(size)) {
                    r.message = 'Choose a size first.';
                } else {
                    FF_Shop.Line line = FF_Shop.check(p, sku, size, quantity);
                    if (!line.valid || line.product.sku != sku) {
                        r.message = line.valid ? 'That product is not sold here.' : line.problem;
                    } else {
                        r = FF_PlaceOrder.place(p, line, r, true);
                    }
                }
            } catch (FF_CustomerHistory.FFException e) {
                r.message = e.getMessage();
            }
            if (r.placed != true) {
                RestContext.response.statusCode = 422;
            }
        }
        RestContext.response.responseBody = Blob.valueOf(JSON.serialize(new Map<String, Object>{
            'placed' => r.placed == true,
            'orderId' => r.orderId,
            'sku' => r.sku,
            'size' => r.size,
            'quantity' => r.quantity,
            'total' => r.total,
            'status' => r.status,
            'message' => r.message
        }));
    }

    private static String text(Object v, Integer max) {
        if (!(v instanceof String)) {
            return v == null ? '' : String.valueOf(v).left(max).trim();
        }
        return ((String) v).left(max).trim();
    }
}
