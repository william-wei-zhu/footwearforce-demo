/**
 * The orders one shopper placed in the demo, with the assistant or on the website, for the storefront's
 * account page.
 *
 * POST /services/apexrest/ff/orders with {"customerId": "..."} answers {"orders": [...]}, newest
 * first. The storefront's server chooses the customer id from its own list, so a visitor cannot
 * name an arbitrary customer. Read only.
 */
@RestResource(urlMapping='/ff/orders')
global without sharing class FF_Orders {
    @HttpPost
    global static void recent() {
        RestContext.response.addHeader('Content-Type', 'application/json');
        String customerId;
        try {
            customerId = (String) ((Map<String, Object>) JSON.deserializeUntyped(RestContext.request.requestBody.toString())).get('customerId');
        } catch (Exception e) {
            customerId = null;
        }
        List<Map<String, Object>> orders = new List<Map<String, Object>>();
        if (String.isBlank(customerId) || customerId.length() > 40) {
            RestContext.response.statusCode = 400;
        } else {
            List<Contact> found = [SELECT Email FROM Contact WHERE Customer_Id__c = :customerId.trim() LIMIT 1];
            // A blank email must never match the many orders that also have none.
            if (!found.isEmpty() && String.isNotBlank(found[0].Email)) {
                for (Web_Order__c o : [
                    SELECT Order_Id__c, Order_Date__c, SKU__c, Product_Name__c, Size__c, Unit_Price__c, Quantity__c, Status__c, Placed_On_Website__c
                    FROM Web_Order__c
                    WHERE (Created_By_Agent__c = TRUE OR Placed_On_Website__c = TRUE) AND Email__c = :found[0].Email
                    ORDER BY CreatedDate DESC, Order_Id__c DESC
                    LIMIT 20
                ]) {
                    orders.add(new Map<String, Object>{
                        'number' => o.Order_Id__c,
                        'date' => o.Order_Date__c == null ? null : String.valueOf(o.Order_Date__c),
                        'sku' => o.SKU__c,
                        'product' => o.Product_Name__c,
                        'size' => o.Size__c == null ? '' : String.valueOf(o.Size__c),
                        'quantity' => o.Quantity__c == null ? 1 : o.Quantity__c.intValue(),
                        'unitPrice' => o.Unit_Price__c,
                        'status' => o.Status__c,
                        'channel' => o.Placed_On_Website__c ? 'website' : 'chat'
                    });
                }
            }
        }
        RestContext.response.responseBody = Blob.valueOf(JSON.serialize(new Map<String, Object>{ 'orders' => orders }));
    }
}
