/**
 * One shopper's full history: the loyalty record, website orders, store purchases and returns.
 *
 * This is the only class that knows where the history comes from. Data 360 decides which records
 * belong to the shopper: its identity resolution ruleset (match on email or phone) links the loyalty
 * record, the website orders and the store receipts into one unified profile. That is how the two
 * store receipts for "M. Chen", which carry only a phone number, are found for Maya. load() asks
 * Data 360 for the linked source records, then reads their details.
 *
 * If Data 360 cannot be reached, or has not linked the shopper yet, load() falls back to joining
 * the same records in Apex on email and phone. Every answer carries `source`, which says which of
 * the two happened, so a presenter can always say truthfully where the data came from.
 *
 * Runs without sharing because the agent's own user has no access to these records.
 */
public without sharing class FF_CustomerHistory {
    public class FFException extends Exception {}

    public class Product {
        public String sku;
        public String name;
        public String line;
        public Boolean waterproof;
        public Boolean sized;
        Product(String sku, String name, String line, Boolean waterproof, Boolean sized) {
            this.sku = sku;
            this.name = name;
            this.line = line;
            this.waterproof = waterproof;
            this.sized = sized;
        }
    }

    public static final Map<String, Product> CATALOG = new Map<String, Product>{
        'FF-RR' => new Product('FF-RR', 'Rainline Road', 'Road Running', false, true),
        'FF-TT' => new Product('FF-TT', 'Tidewater Trail', 'Trail Running', true, true),
        'FF-CH' => new Product('FF-CH', 'Cedar Mid Hiker', 'Hiking', true, true),
        'FF-SJ' => new Product('FF-SJ', 'Stormshell Run Jacket', 'Apparel', true, false),
        'FF-MS' => new Product('FF-MS', 'Merino Trail Socks 3-Pack', 'Accessories', false, false)
    };

    public static final String SOURCE_DATA360 = 'Data 360 unified profile (identity resolution on email and phone)';
    public static final String SOURCE_CRM = 'Salesforce records joined in Apex on email and phone (Data 360 was not available for this request)';
    // Lets tests stand in for Data 360, which cannot be queried from a test.
    @TestVisible
    private static Map<String, Set<Id>> testLinks;

    public class Purchase {
        public String id;
        public String channel; // Website or Store
        public Date purchaseDate;
        public Date deliveredDate; // website orders only
        public String sku;
        public String productName;
        public String size;
        public Decimal price;
        public String status;
        public String storeCity;
        public Boolean returned = false;
        public String returnReason;
    }

    public class Profile {
        public Contact contact;
        public List<Purchase> purchases = new List<Purchase>(); // newest first
        public String source;
        public Integer webCount = 0;
        public Integer storeCount = 0;
        public Integer returnCount = 0;
        public Decimal lifetimeSpend = 0;
        public String firstName() {
            return contact.FirstName;
        }
        public String tier() {
            return contact.Loyalty_Tier__c;
        }
    }

    /** Days a shopper has to return or exchange, counted from delivery. */
    public static Integer returnWindowDays(String tier) {
        if (tier == 'Gold') {
            return 90;
        }
        return tier == 'Silver' ? 45 : 30;
    }

    public static Profile load(String customerId) {
        if (String.isBlank(customerId)) {
            throw new FFException('No signed-in customer.');
        }
        List<Contact> found = [
            SELECT Id, FirstName, LastName, Email, Phone, MailingCity, Customer_Id__c, Loyalty_Tier__c, Loyalty_Points__c, Member_Since__c
            FROM Contact
            WHERE Customer_Id__c = :customerId.trim()
            LIMIT 1
        ];
        if (found.isEmpty()) {
            throw new FFException('No customer found for id ' + customerId + '.');
        }
        Profile p = new Profile();
        p.contact = found[0];
        Map<String, Purchase> byId = new Map<String, Purchase>();
        Map<String, Set<Id>> linked = unifiedLinks(p.contact.Id);
        List<Web_Order__c> orders;
        List<Store_Sale__c> sales;
        if (linked != null) {
            p.source = SOURCE_DATA360;
            Set<Id> orderIds = linked.get('Web_Order__c');
            Set<Id> saleIds = linked.get('Store_Sale__c');
            orders = [
                SELECT Order_Id__c, Order_Date__c, Delivered_Date__c, SKU__c, Product_Name__c, Size__c, Unit_Price__c, Status__c
                FROM Web_Order__c
                WHERE Id IN :orderIds
            ];
            sales = [SELECT Txn_Id__c, Txn_Date__c, Store_City__c, SKU__c, Product_Name__c, Size__c, Unit_Price__c FROM Store_Sale__c WHERE Id IN :saleIds];
        } else {
            p.source = SOURCE_CRM;
            // A blank phone or email must never match the many rows that also have none.
            String phoneKey = String.isBlank(p.contact.Phone) ? '\u0000' : p.contact.Phone;
            String emailKey = String.isBlank(p.contact.Email) ? '\u0000' : p.contact.Email;
            orders = [
                SELECT Order_Id__c, Order_Date__c, Delivered_Date__c, SKU__c, Product_Name__c, Size__c, Unit_Price__c, Status__c
                FROM Web_Order__c
                WHERE Email__c = :emailKey
            ];
            sales = [
                SELECT Txn_Id__c, Txn_Date__c, Store_City__c, SKU__c, Product_Name__c, Size__c, Unit_Price__c
                FROM Store_Sale__c
                WHERE Phone__c = :phoneKey OR Email__c = :emailKey
            ];
        }
        for (Web_Order__c o : orders) {
            Purchase x = new Purchase();
            x.id = o.Order_Id__c;
            x.channel = 'Website';
            x.purchaseDate = o.Order_Date__c;
            x.deliveredDate = o.Delivered_Date__c;
            x.sku = o.SKU__c;
            x.productName = o.Product_Name__c;
            x.size = o.Size__c;
            x.price = o.Unit_Price__c;
            x.status = o.Status__c;
            byId.put(x.id, x);
            p.webCount++;
        }
        for (Store_Sale__c s : sales) {
            Purchase x = new Purchase();
            x.id = s.Txn_Id__c;
            x.channel = 'Store';
            x.purchaseDate = s.Txn_Date__c;
            x.sku = s.SKU__c;
            x.productName = s.Product_Name__c;
            x.size = s.Size__c;
            x.price = s.Unit_Price__c;
            x.status = 'Purchased in store';
            x.storeCity = s.Store_City__c;
            byId.put(x.id, x);
            p.storeCount++;
        }
        for (Return__c r : [SELECT Original_Id__c, Reason__c, Refund_Amount__c FROM Return__c WHERE Original_Id__c IN :byId.keySet()]) {
            Purchase x = byId.get(r.Original_Id__c);
            x.returned = true;
            x.returnReason = r.Reason__c;
            p.returnCount++;
        }
        for (Purchase x : byId.values()) {
            if (!x.returned && x.price != null) {
                p.lifetimeSpend += x.price;
            }
        }
        p.purchases = newestFirst(byId.values());
        return p;
    }

    /**
     * The source records Data 360 has linked to this contact's unified profile, grouped by source
     * object. Null when Data 360 cannot answer or has not linked the contact.
     */
    private static Map<String, Set<Id>> unifiedLinks(Id contactId) {
        if (Test.isRunningTest()) {
            return testLinks;
        }
        try {
            ConnectApi.QuerySqlInput q = new ConnectApi.QuerySqlInput();
            q.sql =
                'SELECT l2.SourceRecordId__c, l2.ssot__DataSourceObjectId__c ' +
                'FROM UnifiedLinkssotIndividualFf__dlm l1 ' +
                'JOIN UnifiedLinkssotIndividualFf__dlm l2 ON l1.UnifiedRecordId__c = l2.UnifiedRecordId__c ' +
                'WHERE l1.SourceRecordId__c = \'' + String.escapeSingleQuotes(String.valueOf(contactId)) + '\'';
            ConnectApi.QuerySqlOutput out = ConnectApi.CdpQuery.querySql(q, 'default');
            Map<String, Set<Id>> links = new Map<String, Set<Id>>{ 'Web_Order__c' => new Set<Id>(), 'Store_Sale__c' => new Set<Id>() };
            Boolean sawContact = false;
            for (ConnectApi.QuerySqlRow r : out.dataRows) {
                String sourceObject = String.valueOf(r.row[1]);
                sawContact = sawContact || sourceObject == 'Contact';
                if (links.containsKey(sourceObject)) {
                    links.get(sourceObject).add((Id) String.valueOf(r.row[0]));
                }
            }
            return sawContact ? links : null;
        } catch (Exception e) {
            System.debug(LoggingLevel.WARN, 'Data 360 lookup failed, using the Apex join: ' + e.getMessage());
            return null;
        }
    }

    private static List<Purchase> newestFirst(List<Purchase> items) {
        List<Purchase> sorted = new List<Purchase>(items);
        // A handful of rows per shopper, so a simple insertion sort is enough.
        for (Integer i = 1; i < sorted.size(); i++) {
            Purchase current = sorted[i];
            Integer j = i - 1;
            while (j >= 0 && sorted[j].purchaseDate < current.purchaseDate) {
                sorted[j + 1] = sorted[j];
                j--;
            }
            sorted[j + 1] = current;
        }
        return sorted;
    }

    /** The website order the shopper most likely means: an exact order id, else the best match on product words, else the newest. */
    public static Purchase findWebOrder(Profile p, String orderOrProduct) {
        String q = String.isBlank(orderOrProduct) ? '' : orderOrProduct.trim().toLowerCase();
        Purchase best;
        Integer bestScore = -1;
        for (Purchase x : p.purchases) {
            if (x.channel != 'Website') {
                continue;
            }
            if (q != '' && x.id.toLowerCase() == q) {
                return x;
            }
            Integer score = matchScore(q, x.sku);
            if (score > bestScore) {
                best = x;
                bestScore = score;
            }
        }
        return best;
    }

    /** The product a shopper's words point at ("trail runners", "the hiker"), or null. */
    public static Product findProduct(String words) {
        Product best;
        Integer bestScore = 0;
        for (Product pr : CATALOG.values()) {
            Integer score = matchScore(String.isBlank(words) ? '' : words.toLowerCase(), pr.sku);
            if (score > bestScore) {
                best = pr;
                bestScore = score;
            }
        }
        return best;
    }

    // Counts how many of the shopper's words appear in the product's name or line. Words are cut to
    // four letters so "runners" still matches "Running".
    private static Integer matchScore(String q, String sku) {
        Product pr = CATALOG.get(sku);
        if (pr == null || String.isBlank(q)) {
            return 0;
        }
        if (q == sku.toLowerCase()) {
            return 100;
        }
        String hay = (pr.name + ' ' + pr.line).toLowerCase();
        Integer score = 0;
        for (String word : q.split('[^a-z0-9]+')) {
            if (word.length() >= 4 && hay.contains(word.left(4))) {
                score++;
            }
        }
        return score;
    }

    public static String pretty(Date d) {
        return d == null ? '' : Datetime.newInstance(d.year(), d.month(), d.day()).format('MMM d, yyyy');
    }
}
