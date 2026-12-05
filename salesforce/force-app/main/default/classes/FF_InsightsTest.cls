@IsTest
private class FF_InsightsTest {
    @IsTest
    static void countsWhatData360Linked() {
        Contact maya = new Contact(FirstName = 'Maya', LastName = 'Chen', Customer_Id__c = 'C-1', Loyalty_Tier__c = 'Gold', Loyalty_Points__c = 10);
        insert maya;
        Date day = Date.newInstance(2026, 5, 10);
        Web_Order__c kept = new Web_Order__c(Name = 'W-1', Order_Id__c = 'W-1', Product_Name__c = 'Rainline Road', Size__c = '9', Unit_Price__c = 150, Order_Date__c = day);
        Web_Order__c stranger = new Web_Order__c(Name = 'W-2', Order_Id__c = 'W-2', Product_Name__c = 'Tidewater Trail', Size__c = '8', Unit_Price__c = 165, Order_Date__c = day);
        insert new List<Web_Order__c>{ kept, stranger };
        Store_Sale__c back = new Store_Sale__c(Name = 'P-1', Txn_Id__c = 'P-1', Product_Name__c = 'Cedar Mid Hiker', Size__c = '9', Unit_Price__c = 185, Txn_Date__c = day, Store_City__c = 'Seattle');
        insert back;
        insert new Return__c(Name = 'R-1', Return_Id__c = 'R-1', Channel__c = 'Store', Original_Id__c = 'P-1', Reason__c = 'Too small', Refund_Amount__c = 185);
        FF_Insights.testLinks = new List<List<String>>{
            new List<String>{ 'U1', 'Contact', maya.Id }, new List<String>{ 'U1', 'Web_Order__c', kept.Id },
            new List<String>{ 'U1', 'Store_Sale__c', back.Id }, new List<String>{ 'U2', 'Web_Order__c', stranger.Id }
        };

        RestContext.response = new RestResponse();
        FF_Insights.get();
        Assert.isTrue(RestContext.response.responseBody.toString().contains('"data360":true'));

        Map<String, Object> out = FF_Insights.build(new List<String>{ 'C-1' });
        Assert.areEqual(2, out.get('unified'));
        Map<String, Integer> overlap = (Map<String, Integer>) out.get('overlap');
        Assert.areEqual(1, overlap.get('cws'));
        Assert.areEqual(1, overlap.get('w'));
        Map<String, Map<String, Decimal>> tiers = (Map<String, Map<String, Decimal>>) out.get('tiers');
        Assert.areEqual(150, tiers.get('Gold').get('spend'), 'the returned hiker is not counted');
        Map<String, Object> person = (Map<String, Object>) ((List<Object>) out.get('people'))[0];
        Assert.areEqual(2, ((List<Object>) person.get('items')).size());

        FF_Insights.testLinks = null;
        Assert.areEqual(false, FF_Insights.build(new List<String>{ 'C-1' }).get('data360'));
    }
}
