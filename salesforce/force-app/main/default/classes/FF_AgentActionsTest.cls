@IsTest
private class FF_AgentActionsTest {
    // Maya: Gold, keeps a 9 in the road shoe, swapped the waterproof hiker from 9 to 9.5 in a store
    // (known there only by phone), and has a week-old Tidewater Trail in 9.
    // Jordan: Bronze, one Tidewater Trail delivered 41 days ago.
    @TestSetup
    static void data() {
        insert new List<Contact>{
            new Contact(FirstName = 'Maya', LastName = 'Chen', Email = 'maya.chen@example.com', Phone = '206-555-0142', Customer_Id__c = 'C-1', Loyalty_Tier__c = 'Gold', Loyalty_Points__c = 1348),
            new Contact(FirstName = 'Jordan', LastName = 'Reyes', Email = 'jordan.reyes@example.com', Phone = '617-555-0187', Customer_Id__c = 'C-2', Loyalty_Tier__c = 'Bronze', Loyalty_Points__c = 165),
            new Contact(FirstName = 'No', LastName = 'History', Customer_Id__c = 'C-3', Loyalty_Tier__c = 'Silver')
        };
        Date today = Date.today();
        insert new List<Web_Order__c>{
            web('W-1', 'maya.chen@example.com', 'FF-RR', 'Rainline Road', '9', 150, today.addDays(-400)),
            web('W-2', 'maya.chen@example.com', 'FF-RR', 'Rainline Road', '9', 150, today.addDays(-200)),
            web('W-3', 'maya.chen@example.com', 'FF-TT', 'Tidewater Trail', '9', 165, today.addDays(-7)),
            web('W-4', 'jordan.reyes@example.com', 'FF-TT', 'Tidewater Trail', '10', 165, today.addDays(-41)),
            web('W-5', 'someone.else@example.com', 'FF-CH', 'Cedar Mid Hiker', '11', 185, today.addDays(-5))
        };
        insert new List<Store_Sale__c>{
            store('P-1', '206-555-0142', '9', today.addDays(-60)),
            store('P-2', '206-555-0142', '9.5', today.addDays(-54)),
            store('P-3', '503-555-0000', '8', today.addDays(-30)),
            new Store_Sale__c(Name = 'P-4', Txn_Id__c = 'P-4', Txn_Date__c = today, SKU__c = 'FF-CH', Product_Name__c = 'Cedar Mid Hiker', Size__c = '12', Unit_Price__c = 185)
        };
        insert new Return__c(Name = 'R-1', Return_Id__c = 'R-1', Channel__c = 'Store', Original_Id__c = 'P-1', Reason__c = 'Too small', Refund_Amount__c = 185);
    }
    static Web_Order__c web(String id, String email, String sku, String name, String size, Decimal price, Date delivered) {
        return new Web_Order__c(Name = id, Order_Id__c = id, Email__c = email, SKU__c = sku, Product_Name__c = name, Size__c = size, Unit_Price__c = price,
            Order_Date__c = delivered.addDays(-4), Delivered_Date__c = delivered, Status__c = 'Delivered');
    }
    static Store_Sale__c store(String id, String phone, String size, Date d) {
        return new Store_Sale__c(Name = id, Txn_Id__c = id, Txn_Date__c = d, Store_City__c = 'Seattle', Customer_Name__c = 'M. Chen', Phone__c = phone,
            SKU__c = 'FF-CH', Product_Name__c = 'Cedar Mid Hiker', Size__c = size, Unit_Price__c = 185);
    }

    @IsTest
    static void snapshotJoinsWebsiteAndStoreHistory() {
        FF_GetCustomerSnapshot.Request req = new FF_GetCustomerSnapshot.Request();
        req.customerId = 'C-1';
        FF_GetCustomerSnapshot.Response r = FF_GetCustomerSnapshot.run(new List<FF_GetCustomerSnapshot.Request>{ req })[0];
        Assert.isTrue(r.found);
        Assert.areEqual('Gold', r.loyaltyTier);
        Assert.areEqual(90, r.returnWindowDays);
        Assert.areEqual(3, r.websiteOrders);
        Assert.areEqual(2, r.storePurchases, 'store purchases are matched by phone, and rows with no phone are not swept in');
        Assert.areEqual(1, r.returns);
        Assert.areEqual(650, r.lifetimeSpend, 'the returned hiker is not counted');
        Assert.isTrue(r.history.contains('Seattle store'));

        req.customerId = 'C-404';
        Assert.isFalse(FF_GetCustomerSnapshot.run(new List<FF_GetCustomerSnapshot.Request>{ req })[0].found);
    }

    @IsTest
    static void usesTheRecordsData360Linked() {
        // Data 360 says only one web order and one store receipt belong to Maya.
        FF_CustomerHistory.testLinks = new Map<String, Set<Id>>{
            'Web_Order__c' => new Map<Id, Web_Order__c>([SELECT Id FROM Web_Order__c WHERE Order_Id__c = 'W-3']).keySet(),
            'Store_Sale__c' => new Map<Id, Store_Sale__c>([SELECT Id FROM Store_Sale__c WHERE Txn_Id__c = 'P-2']).keySet()
        };
        FF_CustomerHistory.Profile p = FF_CustomerHistory.load('C-1');
        Assert.areEqual(FF_CustomerHistory.SOURCE_DATA360, p.source);
        Assert.areEqual(1, p.webCount);
        Assert.areEqual(1, p.storeCount);

        FF_CustomerHistory.testLinks = null;
        Assert.areEqual(FF_CustomerHistory.SOURCE_CRM, FF_CustomerHistory.load('C-1').source, 'falls back to the Apex join when Data 360 has no answer');
    }

    @IsTest
    static void fitUsesTheOtherWaterproofShoe() {
        FF_GetFitRecommendation.Request req = new FF_GetFitRecommendation.Request();
        req.customerId = 'C-1';
        req.product = 'my trail runners';
        req.currentSize = '9';
        FF_GetFitRecommendation.Response r = FF_GetFitRecommendation.run(new List<FF_GetFitRecommendation.Request>{ req })[0];
        Assert.areEqual('Tidewater Trail', r.productName);
        Assert.areEqual('9.5', r.recommendedSize);
        Assert.areEqual('history', r.basis);
        Assert.isTrue(r.evidence.contains('returned size 9 (too small)'), r.evidence);
        Assert.isTrue(r.evidence.contains('kept size 9 in 2 pairs'), r.evidence);
    }

    @IsTest
    static void theWebsiteAloneMissesWhatTheStoreKnows() {
        // The demo's contrast: in the store Maya found half a size up still too small and kept a 10.
        update new List<Store_Sale__c>{
            new Store_Sale__c(Id = [SELECT Id FROM Store_Sale__c WHERE Txn_Id__c = 'P-1'].Id, Size__c = '9.5'),
            new Store_Sale__c(Id = [SELECT Id FROM Store_Sale__c WHERE Txn_Id__c = 'P-2'].Id, Size__c = '10')
        };
        FF_GetFitRecommendation.Request req = new FF_GetFitRecommendation.Request();
        req.customerId = 'C-1';
        req.product = 'my trail runners';
        req.currentSize = '9';
        FF_GetFitRecommendation.Response unified = FF_GetFitRecommendation.run(new List<FF_GetFitRecommendation.Request>{ req })[0];
        Assert.areEqual('10', unified.recommendedSize, 'the size she kept in the other waterproof shoe');
        Assert.isTrue(unified.evidence.contains('returned size 9.5 (too small)'), unified.evidence);

        req.profileMode = 'web_only';
        FF_GetFitRecommendation.Response web = FF_GetFitRecommendation.run(new List<FF_GetFitRecommendation.Request>{ req })[0];
        Assert.areEqual('9.5', web.recommendedSize, 'only the rule of thumb from her road shoes');
        Assert.isFalse(web.evidence.contains('Cedar Mid Hiker'), web.evidence);
        Assert.areEqual(FF_CustomerHistory.SOURCE_WEB_ONLY, web.dataSource);

        FF_CustomerHistory.Profile p = FF_CustomerHistory.load('C-1', ' Web_Only ');
        Assert.areEqual(3, p.webCount);
        Assert.areEqual(0, p.storeCount);
        Assert.areEqual(0, p.returnCount, 'a store return is not visible either');
        Assert.areEqual(2, FF_CustomerHistory.load('C-1', 'anything else').storeCount, 'any other value means the unified profile');
    }

    @IsTest
    static void fitFallsBackToGeneralGuidance() {
        FF_GetFitRecommendation.Request req = new FF_GetFitRecommendation.Request();
        req.customerId = 'C-2';
        req.product = 'Tidewater Trail';
        req.currentSize = '10';
        FF_GetFitRecommendation.Response r = FF_GetFitRecommendation.run(new List<FF_GetFitRecommendation.Request>{ req })[0];
        Assert.areEqual('10.5', r.recommendedSize);
        Assert.areEqual('general', r.basis);

        req.product = 'socks';
        Assert.areEqual('', FF_GetFitRecommendation.run(new List<FF_GetFitRecommendation.Request>{ req })[0].recommendedSize);

        // Road shoe advice from waterproof history: half a size down.
        FF_CustomerHistory.Profile maya = FF_CustomerHistory.load('C-1');
        Assert.areEqual('9', FF_FitAdvisor.recommend(maya, FF_CustomerHistory.CATALOG.get('FF-RR'), null).recommendedSize);
        Assert.areEqual('', FF_FitAdvisor.recommend(FF_CustomerHistory.load('C-3'), FF_CustomerHistory.CATALOG.get('FF-TT'), null).recommendedSize);
    }

    @IsTest
    static void orderStatusKnowsTheWindow() {
        FF_GetOrderStatus.Request req = new FF_GetOrderStatus.Request();
        req.customerId = 'C-1';
        req.orderOrProduct = 'trail runners';
        FF_GetOrderStatus.Response maya = FF_GetOrderStatus.run(new List<FF_GetOrderStatus.Request>{ req })[0];
        Assert.areEqual('W-3', maya.orderId);
        Assert.areEqual('Maya', maya.firstName);
        Assert.isTrue(maya.withinReturnWindow);
        Assert.areEqual(83, maya.daysLeftInWindow);

        req.customerId = 'C-2';
        req.orderOrProduct = null;
        FF_GetOrderStatus.Response jordan = FF_GetOrderStatus.run(new List<FF_GetOrderStatus.Request>{ req })[0];
        Assert.areEqual('W-4', jordan.orderId);
        Assert.isFalse(jordan.withinReturnWindow);
        Assert.isTrue(jordan.summary.contains('Outside the window by 11 days'), jordan.summary);

        req.customerId = 'C-3';
        Assert.isFalse(FF_GetOrderStatus.run(new List<FF_GetOrderStatus.Request>{ req })[0].found);
    }

    static FF_CreateExchange.Response exchange(String customerId, String orderId, String size) {
        FF_CreateExchange.Request req = new FF_CreateExchange.Request();
        req.customerId = customerId;
        req.orderId = orderId;
        req.newSize = size;
        req.reason = 'Too tight';
        return FF_CreateExchange.run(new List<FF_CreateExchange.Request>{ req })[0];
    }

    @IsTest
    static void goldExchangeIsFreeAndNotDuplicated() {
        FF_CreateExchange.Response r = exchange('C-1', 'W-3', '9.5');
        Assert.isTrue(r.created, r.message);
        Assert.areEqual(0, r.fee);
        Assert.areEqual('Express', r.shipping);
        FF_CreateExchange.Response again = exchange('C-1', 'W-3', '9.5');
        Assert.areEqual(r.exchangeNumber, again.exchangeNumber);
        Assert.areEqual(1, [SELECT COUNT() FROM Exchange_Request__c]);
        Assert.areEqual(1, [SELECT COUNT() FROM Case]);
        Exchange_Request__c ex = [SELECT From_Size__c, To_Size__c, Created_By_Agent__c, Contact__r.Customer_Id__c FROM Exchange_Request__c];
        Assert.areEqual(9.5, ex.To_Size__c);
        Assert.isTrue(ex.Created_By_Agent__c);
        Assert.areEqual('C-1', ex.Contact__r.Customer_Id__c);
    }

    @IsTest
    static void exchangeRefusedOutsideWindowOrForSomeoneElsesOrder() {
        FF_CreateExchange.Response late = exchange('C-2', 'W-4', '10.5');
        Assert.isFalse(late.created);
        Assert.isTrue(late.message.contains('outside the 30-day window'), late.message);
        Assert.isFalse(exchange('C-1', 'W-5', '9.5').created, 'another shopper\'s order');
        Assert.isFalse(exchange('C-1', 'W-3', 'huge').created, 'not a size');
        Assert.isFalse(exchange('C-404', 'W-3', '9.5').created);
        Assert.areEqual(0, [SELECT COUNT() FROM Exchange_Request__c]);
    }

    @IsTest
    static void silverInWindowPaysTheStandardFee() {
        update new Contact(Id = [SELECT Id FROM Contact WHERE Customer_Id__c = 'C-2'].Id, Loyalty_Tier__c = 'Silver');
        FF_CreateExchange.Response r = exchange('C-2', 'W-4', '10.5');
        Assert.isTrue(r.created, r.message);
        Assert.areEqual(FF_CreateExchange.STANDARD_FEE, r.fee);
        Assert.areEqual('Standard', r.shipping);
    }

    @IsTest
    static void supportCaseIsOpenedForTheShopper() {
        FF_OpenSupportCase.Request req = new FF_OpenSupportCase.Request();
        req.customerId = 'C-2';
        req.subject = 'Exchange outside the return window';
        req.details = 'Tidewater Trail 10 feels tight.';
        FF_OpenSupportCase.Response r = FF_OpenSupportCase.run(new List<FF_OpenSupportCase.Request>{ req })[0];
        Assert.isTrue(r.created);
        Assert.areEqual('Jordan', [SELECT Contact.FirstName FROM Case].Contact.FirstName);
        req.customerId = '';
        Assert.isFalse(FF_OpenSupportCase.run(new List<FF_OpenSupportCase.Request>{ req })[0].created);
    }
}
