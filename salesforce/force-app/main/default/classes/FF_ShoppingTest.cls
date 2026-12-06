@IsTest
private class FF_ShoppingTest {
    private static final String KEY = '11111111-2222-3333-4444-555555555555';

    // Maya keeps a 9 in the road shoe and swapped the waterproof hiker from 9 to 9.5 in a store.
    @TestSetup
    static void data() {
        insert new List<Contact>{
            new Contact(FirstName = 'Maya', LastName = 'Chen', Email = 'maya.chen@example.com', Phone = '206-555-0142', Customer_Id__c = 'C-1', Loyalty_Tier__c = 'Gold'),
            new Contact(FirstName = 'No', LastName = 'History', Email = 'no.history@example.com', Customer_Id__c = 'C-3', Loyalty_Tier__c = 'Silver')
        };
        Date today = Date.today();
        insert new Web_Order__c(Name = 'W-1', Order_Id__c = 'W-1', Email__c = 'maya.chen@example.com', SKU__c = 'FF-RR', Product_Name__c = 'Rainline Road', Size__c = '9',
            Unit_Price__c = 150, Order_Date__c = today.addDays(-200), Delivered_Date__c = today.addDays(-196), Status__c = 'Delivered');
        insert new List<Store_Sale__c>{
            new Store_Sale__c(Name = 'P-1', Txn_Id__c = 'P-1', Txn_Date__c = today.addDays(-60), Store_City__c = 'Seattle', Phone__c = '206-555-0142', SKU__c = 'FF-CH', Product_Name__c = 'Cedar Mid Hiker', Size__c = '9', Unit_Price__c = 185),
            new Store_Sale__c(Name = 'P-2', Txn_Id__c = 'P-2', Txn_Date__c = today.addDays(-54), Store_City__c = 'Seattle', Phone__c = '206-555-0142', SKU__c = 'FF-CH', Product_Name__c = 'Cedar Mid Hiker', Size__c = '9.5', Unit_Price__c = 185)
        };
        insert new Return__c(Name = 'R-1', Return_Id__c = 'R-1', Channel__c = 'Store', Original_Id__c = 'P-1', Reason__c = 'Too small', Refund_Amount__c = 185);
    }

    static FF_ReviewOrder.Response review(String customerId, String product, String size, String quantity) {
        FF_ReviewOrder.Request req = new FF_ReviewOrder.Request();
        req.customerId = customerId;
        req.product = product;
        req.size = size;
        req.quantity = quantity;
        req.turnKey = KEY;
        return FF_ReviewOrder.run(new List<FF_ReviewOrder.Request>{ req })[0];
    }
    static FF_PlaceOrder.Response place(String customerId, String sku, String size, String quantity) {
        FF_PlaceOrder.Request req = new FF_PlaceOrder.Request();
        req.customerId = customerId;
        req.sku = sku;
        req.size = size;
        req.quantity = quantity;
        req.turnKey = KEY;
        return FF_PlaceOrder.run(new List<FF_PlaceOrder.Request>{ req })[0];
    }

    @IsTest
    static void reviewProposesTheSizeFromHistory() {
        FF_ReviewOrder.Response r = review('C-1', 'trail runners', null, null);
        Assert.isTrue(r.valid, r.message);
        Assert.areEqual('FF-TT', r.sku);
        Assert.areEqual('9.5', r.size, 'the waterproof trail shoe follows the waterproof hiker she kept');
        Assert.areEqual('history', r.sizeBasis);
        Assert.areEqual('1', r.quantity);
        Assert.areEqual(165, r.total);
        Assert.areEqual(0, [SELECT COUNT() FROM Web_Order__c WHERE Created_By_Agent__c = TRUE], 'a review places nothing');
    }

    @IsTest
    static void reviewProposesTheSameSizeWhenTheOnlyShoeOnFileIsThisOne() {
        // Like Jordan: one pair of trail runners, kept, and no other shoe to compare against.
        insert new Web_Order__c(Name = 'W-9', Order_Id__c = 'W-9', Email__c = 'no.history@example.com', SKU__c = 'FF-TT', Product_Name__c = 'Tidewater Trail', Size__c = '10',
            Unit_Price__c = 165, Order_Date__c = Date.today().addDays(-50), Delivered_Date__c = Date.today().addDays(-46), Status__c = 'Delivered');
        FF_ReviewOrder.Response r = review('C-3', 'trail runners', null, null);
        Assert.isTrue(r.valid, r.message);
        Assert.isFalse(r.needsSize, 'a kept pair of the same shoe gives the size');
        Assert.areEqual('10', r.size);
        Assert.areEqual('history', r.sizeBasis);
    }

    @IsTest
    static void reviewRefusesWhatCannotBeOrdered() {
        Assert.isFalse(review('C-1', 'a kayak', null, null).valid);
        Assert.isFalse(review('C-1', 'Tidewater Trail', '9.25', null).valid);
        Assert.isFalse(review('C-1', 'Tidewater Trail', '9.5', '7').valid);
        Assert.isFalse(review('C-1', 'Tidewater Trail', '9.5', 'lots').valid);
        Assert.isFalse(review('C-404', 'Tidewater Trail', '9.5', '1').valid);
        FF_ReviewOrder.Response noSize = review('C-3', 'Rainline Road', null, null);
        Assert.isFalse(noSize.valid);
        Assert.isTrue(noSize.needsSize, 'nothing to go on, so the shopper has to choose');
        FF_ReviewOrder.Response socks = review('C-3', 'merino socks', null, '2');
        Assert.isTrue(socks.valid, socks.message);
        Assert.areEqual('', socks.size);
        Assert.areEqual(72, socks.total);
    }

    @IsTest
    static void placingCreatesOneOrderAndItShowsUpInHistory() {
        FF_PlaceOrder.Response r = place('C-1', 'FF-TT', '9.5', '2');
        Assert.isTrue(r.placed, r.message);
        Assert.areEqual('WEB-90001', r.orderId);
        Assert.areEqual(330, r.total);
        Assert.areEqual('', r.pendingSku);
        Web_Order__c o = [SELECT Email__c, Size__c, Quantity__c, Unit_Price__c, Status__c, Order_Date__c, Product_Line__c FROM Web_Order__c WHERE Order_Id__c = 'WEB-90001'];
        Assert.areEqual('maya.chen@example.com', o.Email__c);
        Assert.areEqual(2, o.Quantity__c);
        Assert.areEqual(165, o.Unit_Price__c);
        Assert.areEqual('Processing', o.Status__c);
        Assert.areEqual(Date.today(), o.Order_Date__c);

        // Asking again for the same thing does not place a second order.
        Assert.areEqual('WEB-90001', place('C-1', 'FF-TT', '9.5', '2').orderId);
        Assert.areEqual(1, [SELECT COUNT() FROM Web_Order__c WHERE Created_By_Agent__c = TRUE]);
        // A different item does.
        Assert.areEqual('WEB-90002', place('C-1', 'FF-MS', null, '1').orderId);

        // Data 360 has not matched the new orders yet. The history still includes them, and says so.
        FF_CustomerHistory.testLinks = new Map<String, Set<Id>>{
            'Web_Order__c' => new Map<Id, Web_Order__c>([SELECT Id FROM Web_Order__c WHERE Order_Id__c = 'W-1']).keySet(),
            'Store_Sale__c' => new Map<Id, Store_Sale__c>([SELECT Id FROM Store_Sale__c]).keySet()
        };
        FF_CustomerHistory.Profile p = FF_CustomerHistory.load('C-1');
        Assert.areEqual(3, p.webCount);
        Assert.isTrue(p.source.endsWith(FF_CustomerHistory.SOURCE_NEW_ORDERS));
        Assert.areEqual(150 + 185 + 330 + 36, p.lifetimeSpend, 'two pairs count twice, and the returned hiker not at all');

        FF_GetOrderStatus.Request status = new FF_GetOrderStatus.Request();
        status.customerId = 'C-1';
        FF_GetOrderStatus.Response latest = FF_GetOrderStatus.run(new List<FF_GetOrderStatus.Request>{ status })[0];
        Assert.isTrue(latest.orderId.startsWith('WEB-9'), 'the newest order is one just placed');
        Assert.isFalse(latest.withinReturnWindow, 'not delivered yet');
        Assert.isTrue(latest.summary.contains('not been delivered yet'));

        // Described by product, the pair she already has wins over the one still on its way.
        insert new Web_Order__c(Name = 'W-9', Order_Id__c = 'W-9', Email__c = 'maya.chen@example.com', SKU__c = 'FF-TT', Product_Name__c = 'Tidewater Trail', Size__c = '9',
            Unit_Price__c = 165, Order_Date__c = Date.today().addDays(-12), Delivered_Date__c = Date.today().addDays(-8), Status__c = 'Delivered');
        FF_CustomerHistory.testLinks = null;
        status.orderOrProduct = 'Trail Runners';
        Assert.areEqual('W-9', FF_GetOrderStatus.run(new List<FF_GetOrderStatus.Request>{ status })[0].orderId);

        FF_CreateExchange.Request ex = new FF_CreateExchange.Request();
        ex.customerId = 'C-1';
        ex.orderId = 'WEB-90001';
        ex.newSize = '10';
        Assert.isFalse(FF_CreateExchange.run(new List<FF_CreateExchange.Request>{ ex })[0].created, 'nothing to exchange before delivery');
    }

    @IsTest
    static void placingChecksEverythingAgain() {
        Assert.isFalse(place('C-1', '', '9.5', '1').placed, 'nothing reviewed');
        Assert.isFalse(place('C-1', 'trail runners', '9.5', '1').placed, 'only an exact SKU from the review');
        Assert.isFalse(place('C-1', 'FF-TT', null, '1').placed, 'a shoe needs its size settled');
        Assert.isFalse(place('C-1', 'FF-TT', '9.25', '1').placed);
        Assert.isFalse(place('C-1', 'FF-TT', '9.5', '4').placed);
        Assert.isFalse(place('C-404', 'FF-TT', '9.5', '1').placed);
        Assert.areEqual(0, [SELECT COUNT() FROM Web_Order__c WHERE Created_By_Agent__c = TRUE]);
    }

    @IsTest
    static void browsingListsProducts() {
        FF_BrowseProducts.Request req = new FF_BrowseProducts.Request();
        req.turnKey = KEY;
        Assert.areEqual(5, FF_BrowseProducts.run(new List<FF_BrowseProducts.Request>{ req })[0].count);
        req.words = 'some new shoes';
        Assert.areEqual('FF-RR,FF-TT,FF-CH', FF_BrowseProducts.run(new List<FF_BrowseProducts.Request>{ req })[0].skus);
        req.words = 'the hiker';
        Assert.areEqual('FF-CH', FF_BrowseProducts.run(new List<FF_BrowseProducts.Request>{ req })[0].skus);
    }

    @IsTest
    static void actionsNoteWhatTheyDidAndTheNoteIsReadOnce() {
        review('C-1', 'trail runners', null, null);
        place('C-1', 'FF-TT', '9.5', '1');
        Agent_Turn__c stale = new Agent_Turn__c(Key__c = '99999999-2222-3333-4444-555555555555', Steps__c = '[]');
        insert stale;
        Test.setCreatedDate(stale.Id, Datetime.now().addHours(-2));

        RestContext.request = new RestRequest();
        RestContext.request.requestBody = Blob.valueOf('{"key":"' + KEY + '"}');
        RestContext.response = new RestResponse();
        FF_Turn.take();
        Map<String, Object> body = (Map<String, Object>) JSON.deserializeUntyped(RestContext.response.responseBody.toString());
        List<Object> steps = (List<Object>) body.get('steps');
        Assert.areEqual(2, steps.size());
        Map<String, Object> first = (Map<String, Object>) steps[0];
        Assert.areEqual('review_order', first.get('action'));
        Assert.areEqual('9.5', ((Map<String, Object>) first.get('out')).get('size'));
        Assert.areEqual('place_order', ((Map<String, Object>) steps[1]).get('action'));
        Assert.areEqual(0, [SELECT COUNT() FROM Agent_Turn__c], 'read once, and stale notes are cleared');

        RestContext.response = new RestResponse();
        FF_Turn.take();
        Assert.areEqual('{"steps":[]}', RestContext.response.responseBody.toString());

        RestContext.request.requestBody = Blob.valueOf('{"key":"not a key"}');
        RestContext.response = new RestResponse();
        FF_Turn.take();
        Assert.areEqual(400, RestContext.response.statusCode);

        // A missing or malformed key notes nothing.
        FF_Turn.log(null, 'x', 0, null);
        FF_Turn.log('nope', 'x', 0, null);
        Assert.areEqual(0, [SELECT COUNT() FROM Agent_Turn__c]);
    }

    @IsTest
    static void theAccountPageListsOnlyThisShoppersChatOrders() {
        place('C-1', 'FF-TT', '9.5', '2');
        place('C-3', 'FF-TT', '10', '1');
        RestContext.request = new RestRequest();
        RestContext.request.requestBody = Blob.valueOf('{"customerId":"C-1"}');
        RestContext.response = new RestResponse();
        FF_Orders.recent();
        List<Object> orders = (List<Object>) ((Map<String, Object>) JSON.deserializeUntyped(RestContext.response.responseBody.toString())).get('orders');
        Assert.areEqual(1, orders.size());
        Map<String, Object> first = (Map<String, Object>) orders[0];
        Assert.areEqual('FF-TT', first.get('sku'));
        Assert.areEqual(2, first.get('quantity'));
        Assert.isTrue(String.valueOf(first.get('number')).startsWith('WEB-9'));

        RestContext.request.requestBody = Blob.valueOf('{"customerId":"C-404"}');
        RestContext.response = new RestResponse();
        FF_Orders.recent();
        Assert.areEqual('{"orders":[]}', RestContext.response.responseBody.toString());

        RestContext.request.requestBody = Blob.valueOf('nonsense');
        RestContext.response = new RestResponse();
        FF_Orders.recent();
        Assert.areEqual(400, RestContext.response.statusCode);
    }

    static Map<String, Object> checkout(String customerId, String sku, String size, String quantity) {
        RestContext.request = new RestRequest();
        RestContext.response = new RestResponse();
        RestContext.request.requestBody = Blob.valueOf(JSON.serialize(new Map<String, Object>{
            'customerId' => customerId, 'sku' => sku, 'size' => size, 'quantity' => quantity
        }));
        FF_Checkout.order();
        return (Map<String, Object>) JSON.deserializeUntyped(RestContext.response.responseBody.toString());
    }

    @IsTest
    static void theProductPagePlacesOrdersInTheSameRunAsTheChat() {
        Assert.areEqual('WEB-90001', place('C-1', 'FF-TT', '10', '1').orderId);
        Map<String, Object> r = checkout('C-1', 'FF-TT', '10', '1');
        Assert.isTrue((Boolean) r.get('placed'), (String) r.get('message'));
        Assert.areEqual('WEB-90002', r.get('orderId'), 'a website order is not taken for the chat order before it');
        Web_Order__c o = [SELECT Placed_On_Website__c, Created_By_Agent__c, Size__c, Status__c FROM Web_Order__c WHERE Order_Id__c = 'WEB-90002'];
        Assert.isTrue(o.Placed_On_Website__c);
        Assert.isFalse(o.Created_By_Agent__c);
        Assert.areEqual('10', o.Size__c);
        Assert.areEqual('Processing', o.Status__c);
        // Pressing the button twice does not place a second order.
        Assert.areEqual('WEB-90002', checkout('C-1', 'FF-TT', '10', '1').get('orderId'));
        Assert.areEqual(1, [SELECT COUNT() FROM Web_Order__c WHERE Placed_On_Website__c = TRUE]);
        // The next chat order follows on.
        Assert.areEqual('WEB-90003', place('C-1', 'FF-MS', null, '1').orderId);

        // The account page lists both, and says which way each was placed.
        RestContext.request = new RestRequest();
        RestContext.response = new RestResponse();
        RestContext.request.requestBody = Blob.valueOf('{"customerId":"C-1"}');
        FF_Orders.recent();
        List<Object> listed = (List<Object>) ((Map<String, Object>) JSON.deserializeUntyped(RestContext.response.responseBody.toString())).get('orders');
        Assert.areEqual(3, listed.size());
        Set<String> channels = new Set<String>();
        for (Object x : listed) {
            channels.add((String) ((Map<String, Object>) x).get('channel'));
        }
        Assert.areEqual(new Set<String>{ 'chat', 'website' }, channels);
    }

    @IsTest
    static void theProductPageRefusesWhatCannotBeOrdered() {
        Assert.isFalse((Boolean) checkout('C-1', 'FF-TT', '', '1').get('placed'), 'a shoe needs a chosen size');
        Assert.isFalse((Boolean) checkout('C-1', 'FF-TT', '9.25', '1').get('placed'));
        Assert.isFalse((Boolean) checkout('C-1', 'FF-TT', '10', '9').get('placed'));
        Assert.isFalse((Boolean) checkout('C-1', 'trail', '10', '1').get('placed'), 'only an exact SKU');
        Assert.isFalse((Boolean) checkout('C-404', 'FF-TT', '10', '1').get('placed'));
        Assert.areEqual(422, RestContext.response.statusCode);
        Assert.isFalse((Boolean) checkout('', 'FF-TT', '10', '1').get('placed'));
        Assert.areEqual(400, RestContext.response.statusCode);
        Assert.areEqual(0, [SELECT COUNT() FROM Web_Order__c WHERE Placed_On_Website__c = TRUE]);
        Map<String, Object> socks = checkout('C-1', 'FF-MS', '', '2');
        Assert.isTrue((Boolean) socks.get('placed'), (String) socks.get('message'));
    }
}
