/**
 * The numbers behind the storefront's Insights page, as one read-only JSON answer:
 * GET /services/apexrest/ff/insights
 *
 * Data 360 says which loyalty record, website orders and store receipts belong to the same person
 * (its unified link table). Everything else is counted from the CRM records themselves. If Data 360
 * cannot be reached the answer says `data360: false` and leaves out the parts that depend on it,
 * so the website can show its saved copy instead of a wrong picture.
 *
 * Runs without sharing for the same reason as FF_CustomerHistory: the site's own user reads through
 * this class only. It returns totals and the two demo personas, never the whole customer list.
 */
@RestResource(urlMapping='/ff/insights')
global without sharing class FF_Insights {
    // Lets tests stand in for Data 360: rows of [unified id, source object, source record id].
    @TestVisible
    private static List<List<String>> testLinks;
    private static final List<String> PERSONAS = new List<String>{ 'C-10001', 'C-10002' };
    private static final List<String> SIZED = new List<String>{ 'Cedar Mid Hiker', 'Tidewater Trail', 'Rainline Road' };

    @HttpGet
    global static void get() {
        RestContext.response.addHeader('Content-Type', 'application/json');
        RestContext.response.responseBody = Blob.valueOf(JSON.serialize(build(PERSONAS)));
    }

    private static List<List<String>> links() {
        if (Test.isRunningTest()) {
            return testLinks;
        }
        try {
            ConnectApi.QuerySqlInput q = new ConnectApi.QuerySqlInput();
            q.sql = 'SELECT UnifiedRecordId__c, ssot__DataSourceObjectId__c, SourceRecordId__c FROM UnifiedLinkssotIndividualFf__dlm';
            List<List<String>> rows = new List<List<String>>();
            for (ConnectApi.QuerySqlRow r : ConnectApi.CdpQuery.querySql(q, 'default').dataRows) {
                rows.add(new List<String>{ String.valueOf(r.row[0]), String.valueOf(r.row[1]), String.valueOf(r.row[2]) });
            }
            return rows.isEmpty() ? null : rows;
        } catch (Exception e) {
            System.debug(LoggingLevel.WARN, 'Data 360 lookup failed: ' + e.getMessage());
            return null;
        }
    }

    public static Map<String, Object> build(List<String> personaIds) {
        Map<String, Object> out = new Map<String, Object>{ 'generatedAt' => Datetime.now() };
        List<Contact> contacts = [SELECT Id, FirstName, LastName, Email, Customer_Id__c, Loyalty_Tier__c, Loyalty_Points__c, MailingCity FROM Contact WHERE Customer_Id__c != NULL];
        List<Web_Order__c> web = [SELECT Id, Order_Id__c, Product_Name__c, Size__c, Unit_Price__c, Quantity__c, Order_Date__c, Email__c, First_Name__c, Created_By_Agent__c, CreatedDate FROM Web_Order__c];
        List<Store_Sale__c> store = [SELECT Id, Txn_Id__c, Product_Name__c, Size__c, Unit_Price__c, Txn_Date__c, Store_City__c FROM Store_Sale__c];
        Map<String, String> returnReason = new Map<String, String>();
        for (Return__c r : [SELECT Original_Id__c, Reason__c FROM Return__c]) {
            returnReason.put(r.Original_Id__c, r.Reason__c);
        }
        Integer tooSmall = 0;
        for (String reason : returnReason.values()) {
            tooSmall += reason == 'Too small' ? 1 : 0;
        }
        out.put('totals', new Map<String, Object>{ 'loyalty' => contacts.size(), 'web' => web.size(), 'store' => store.size(), 'returns' => returnReason.size(), 'tooSmall' => tooSmall });

        // Who is who, according to Data 360.
        Map<String, Set<String>> sourcesOf = new Map<String, Set<String>>();
        Map<String, Id> contactOf = new Map<String, Id>();
        Map<String, List<Id>> recordsOf = new Map<String, List<Id>>();
        List<List<String>> rows = links();
        out.put('data360', rows != null);
        for (List<String> row : rows == null ? new List<List<String>>() : rows) {
            if (!sourcesOf.containsKey(row[0])) {
                sourcesOf.put(row[0], new Set<String>());
                recordsOf.put(row[0], new List<Id>());
            }
            sourcesOf.get(row[0]).add(row[1]);
            if (row[1] == 'Contact') {
                contactOf.put(row[0], (Id) row[2]);
            } else {
                recordsOf.get(row[0]).add((Id) row[2]);
            }
        }
        Map<String, Integer> overlap = new Map<String, Integer>();
        Map<Id, Id> ownerOf = new Map<Id, Id>(); // purchase record -> loyalty contact
        for (String unified : sourcesOf.keySet()) {
            Set<String> s = sourcesOf.get(unified);
            String key = (s.contains('Contact') ? 'c' : '') + (s.contains('Web_Order__c') ? 'w' : '') + (s.contains('Store_Sale__c') ? 's' : '');
            overlap.put(key, (overlap.containsKey(key) ? overlap.get(key) : 0) + 1);
            if (contactOf.containsKey(unified)) {
                for (Id rec : recordsOf.get(unified)) {
                    ownerOf.put(rec, contactOf.get(unified));
                }
            }
        }
        // Orders the assistant placed are not in Data 360 until its next refresh and matching run, so
        // they are given to their loyalty member by the email they were placed with.
        Map<String, Id> contactByEmail = new Map<String, Id>();
        for (Contact c : contacts) {
            if (String.isNotBlank(c.Email)) {
                contactByEmail.put(c.Email.toLowerCase(), c.Id);
            }
        }
        List<Web_Order__c> placed = new List<Web_Order__c>();
        for (Web_Order__c o : web) {
            if (o.Created_By_Agent__c) {
                placed.add(o);
                if (!ownerOf.containsKey(o.Id) && String.isNotBlank(o.Email__c) && contactByEmail.containsKey(o.Email__c.toLowerCase())) {
                    ownerOf.put(o.Id, contactByEmail.get(o.Email__c.toLowerCase()));
                }
            }
        }
        out.put('unified', sourcesOf.size());
        out.put('overlap', overlap);

        // One pass over every purchase: sales by quarter, units and too-small returns by product,
        // net spend by loyalty member, and the two personas' histories.
        Map<Id, Contact> contactById = new Map<Id, Contact>(contacts);
        Map<String, Map<String, Decimal>> quarters = new Map<String, Map<String, Decimal>>();
        Map<String, Map<String, Integer>> products = new Map<String, Map<String, Integer>>();
        Map<Id, Decimal> spend = new Map<Id, Decimal>();
        Map<Id, List<Object>> history = new Map<Id, List<Object>>();
        Set<String> personaSet = new Set<String>(personaIds);
        for (SObject rec : combine(web, store)) {
            Boolean isWeb = rec.getSObjectType() == Web_Order__c.SObjectType;
            Date d = (Date) rec.get(isWeb ? 'Order_Date__c' : 'Txn_Date__c');
            String sourceId = (String) rec.get(isWeb ? 'Order_Id__c' : 'Txn_Id__c');
            String product = (String) rec.get('Product_Name__c');
            Decimal price = (Decimal) rec.get('Unit_Price__c');
            Decimal quantity = isWeb ? (Decimal) rec.get('Quantity__c') : null;
            price = (price == null ? 0 : price) * (quantity == null || quantity < 1 ? 1 : quantity);
            String reason = returnReason.get(sourceId);
            if (d != null) {
                String quarter = d.year() + ' Q' + ((d.month() - 1) / 3 + 1);
                if (!quarters.containsKey(quarter)) {
                    quarters.put(quarter, new Map<String, Decimal>{ 'web' => 0, 'store' => 0 });
                }
                String channel = isWeb ? 'web' : 'store';
                quarters.get(quarter).put(channel, quarters.get(quarter).get(channel) + price);
            }
            if (!products.containsKey(product)) {
                products.put(product, new Map<String, Integer>{ 'units' => 0, 'small' => 0 });
            }
            products.get(product).put('units', products.get(product).get('units') + 1);
            if (reason == 'Too small') {
                products.get(product).put('small', products.get(product).get('small') + 1);
            }
            Id owner = ownerOf.get(rec.Id);
            if (owner == null || !contactById.containsKey(owner)) {
                continue;
            }
            if (reason == null) {
                spend.put(owner, (spend.containsKey(owner) ? spend.get(owner) : 0) + price);
            }
            if (personaSet.contains(contactById.get(owner).Customer_Id__c)) {
                if (!history.containsKey(owner)) {
                    history.put(owner, new List<Object>());
                }
                history.get(owner).add(new Map<String, Object>{
                    'd' => d, 'ch' => isWeb ? 'web' : 'store', 'id' => sourceId, 'p' => product, 'size' => rec.get('Size__c'),
                    'price' => price, 'city' => isWeb ? null : rec.get('Store_City__c'), 'ret' => reason
                });
            }
        }
        List<Object> quarterList = new List<Object>();
        List<String> quarterKeys = new List<String>(quarters.keySet());
        quarterKeys.sort();
        for (String k : quarterKeys) {
            quarterList.add(new Map<String, Object>{ 'q' => k, 'web' => quarters.get(k).get('web'), 'store' => quarters.get(k).get('store') });
        }
        out.put('quarters', quarterList);
        List<Object> small = new List<Object>();
        for (String name : SIZED) {
            if (products.containsKey(name)) {
                small.add(new Map<String, Object>{ 'name' => name, 'units' => products.get(name).get('units'), 'small' => products.get(name).get('small') });
            }
        }
        out.put('small', small);

        Map<String, Map<String, Decimal>> tiers = new Map<String, Map<String, Decimal>>();
        List<Object> people = new List<Object>();
        for (Contact c : contacts) {
            String tier = c.Loyalty_Tier__c == null ? 'None' : c.Loyalty_Tier__c;
            if (!tiers.containsKey(tier)) {
                tiers.put(tier, new Map<String, Decimal>{ 'members' => 0, 'spend' => 0 });
            }
            tiers.get(tier).put('members', tiers.get(tier).get('members') + 1);
            tiers.get(tier).put('spend', tiers.get(tier).get('spend') + (spend.containsKey(c.Id) ? spend.get(c.Id) : 0));
            if (personaSet.contains(c.Customer_Id__c)) {
                people.add(new Map<String, Object>{
                    'id' => c.Customer_Id__c, 'name' => c.FirstName + ' ' + c.LastName, 'tier' => tier, 'points' => c.Loyalty_Points__c,
                    'city' => c.MailingCity, 'items' => history.containsKey(c.Id) ? history.get(c.Id) : new List<Object>()
                });
            }
        }
        out.put('tiers', tiers);
        out.put('people', people);

        // What the shopping assistant has done: the exchanges it created.
        List<Object> recent = new List<Object>();
        for (Exchange_Request__c e : [
            SELECT Name, Product_Name__c, From_Size__c, To_Size__c, Shipping__c, Fee__c, CreatedDate, Contact__r.FirstName
            FROM Exchange_Request__c WHERE Created_By_Agent__c = TRUE ORDER BY CreatedDate DESC LIMIT 5
        ]) {
            recent.add(new Map<String, Object>{
                'number' => e.Name, 'who' => e.Contact__r.FirstName, 'product' => e.Product_Name__c, 'fromSize' => e.From_Size__c,
                'toSize' => e.To_Size__c, 'shipping' => e.Shipping__c, 'fee' => e.Fee__c, 'at' => e.CreatedDate
            });
        }
        out.put('exchanges', new Map<String, Object>{ 'count' => [SELECT COUNT() FROM Exchange_Request__c WHERE Created_By_Agent__c = TRUE], 'recent' => recent });

        // And the orders it placed, newest first.
        List<Object> orders = new List<Object>();
        for (Web_Order__c o : [
            SELECT Order_Id__c, First_Name__c, Product_Name__c, Size__c, Quantity__c, Unit_Price__c, CreatedDate
            FROM Web_Order__c WHERE Created_By_Agent__c = TRUE ORDER BY CreatedDate DESC, Order_Id__c DESC LIMIT 5
        ]) {
            Decimal quantity = o.Quantity__c == null || o.Quantity__c < 1 ? 1 : o.Quantity__c;
            orders.add(new Map<String, Object>{
                'number' => o.Order_Id__c, 'who' => o.First_Name__c, 'product' => o.Product_Name__c, 'size' => o.Size__c,
                'quantity' => quantity, 'total' => (o.Unit_Price__c == null ? 0 : o.Unit_Price__c) * quantity, 'at' => o.CreatedDate
            });
        }
        out.put('orders', new Map<String, Object>{ 'count' => placed.size(), 'recent' => orders });
        return out;
    }

    private static List<SObject> combine(List<SObject> a, List<SObject> b) {
        List<SObject> all = new List<SObject>();
        all.addAll(a);
        all.addAll(b);
        return all;
    }
}
