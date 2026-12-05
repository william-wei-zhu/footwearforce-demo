/**
 * One shopper's full history: the loyalty record, website orders, store purchases and returns.
 *
 * This is the only class that knows where the history comes from. Today it joins the records in
 * Apex: website orders by email, store purchases by phone (the stores know Maya only as "M. Chen"
 * plus a phone number). Once Data 360 has unified the same sources, load() switches to reading the
 * unified profile and nothing else in the agent has to change. Every answer carries `source`, so a
 * presenter can always say truthfully where the data came from.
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

    public static final String SOURCE_CRM = 'Salesforce records joined in Apex on email and phone (Data 360 unified profile not connected yet)';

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
        p.source = SOURCE_CRM;
        String email = p.contact.Email;
        String phone = p.contact.Phone;

        Map<String, Purchase> byId = new Map<String, Purchase>();
        if (String.isNotBlank(email)) {
            for (Web_Order__c o : [
                SELECT Order_Id__c, Order_Date__c, Delivered_Date__c, SKU__c, Product_Name__c, Size__c, Unit_Price__c, Status__c
                FROM Web_Order__c
                WHERE Email__c = :email
            ]) {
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
        }
        // A blank phone or email must never match the many store rows that also have none.
        String phoneKey = String.isBlank(phone) ? '\u0000' : phone;
        String emailKey = String.isBlank(email) ? '\u0000' : email;
        for (Store_Sale__c s : [
            SELECT Txn_Id__c, Txn_Date__c, Store_City__c, SKU__c, Product_Name__c, Size__c, Unit_Price__c
            FROM Store_Sale__c
            WHERE Phone__c = :phoneKey OR Email__c = :emailKey
        ]) {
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
