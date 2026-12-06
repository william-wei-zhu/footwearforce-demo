/**
 * The rules for ordering in chat, in one place: which products exist, which sizes and quantities are
 * allowed, and what an order costs. Review Order and Place Order both check through here, so an order
 * that was never reviewed cannot be placed by wording alone.
 */
public without sharing class FF_Shop {
    public static final Integer MAX_QUANTITY = 3;
    public static final String NO_PAYMENT = 'This is a demo store, so the order is real in Salesforce but nothing is charged.';

    public class Line {
        public Boolean valid = false;
        public Boolean needsSize = false;
        public FF_CustomerHistory.Product product;
        public String size; // empty for products without sizes
        public Integer quantity = 1;
        public Decimal total;
        public String sizeBasis; // 'chosen', 'history', 'general', or empty for products without sizes
        public String evidence;
        public String problem;
    }

    /** The size of the most recent pair of this shoe that the shopper bought and did not return. */
    private static FF_FitAdvisor.Advice sameShoeAgain(FF_CustomerHistory.Profile p, FF_CustomerHistory.Product product) {
        FF_FitAdvisor.Advice a = new FF_FitAdvisor.Advice();
        FF_CustomerHistory.Purchase last;
        for (FF_CustomerHistory.Purchase x : p.purchases) {
            if (x.sku != product.sku || x.returned || String.isBlank(x.size) || !FF_CustomerHistory.SIZES.contains(x.size.trim().removeEnd('.0'))) {
                continue;
            }
            if (last == null || (x.purchaseDate != null && (last.purchaseDate == null || x.purchaseDate > last.purchaseDate))) {
                last = x;
            }
        }
        if (last != null) {
            a.recommendedSize = last.size.trim().removeEnd('.0');
            a.basis = 'history';
            a.evidence = product.name + ': bought size ' + a.recommendedSize + ' before, ' + (last.channel == 'Store' ? 'in a store' : 'online') +
                ', and kept it. No other shoe purchases on file, so the same size again.';
        }
        return a;
    }

    /** Checks one order line. When a shoe has no size given, proposes the shopper's size from their history. */
    public static Line check(FF_CustomerHistory.Profile p, String productWords, String size, String quantity) {
        Line line = new Line();
        line.product = FF_CustomerHistory.findProduct(productWords);
        if (line.product == null) {
            line.problem = 'Could not tell which product the shopper means. The store sells the ' + String.join(productNames(), ', ') + '.';
            return line;
        }
        Integer qty = 1;
        if (String.isNotBlank(quantity)) {
            try {
                qty = Decimal.valueOf(quantity.trim()).intValue();
            } catch (Exception e) {
                qty = 0;
            }
        }
        if (qty < 1 || qty > MAX_QUANTITY) {
            line.problem = 'The quantity must be between 1 and ' + MAX_QUANTITY + '.';
            return line;
        }
        line.quantity = qty;
        if (line.product.sized) {
            String wanted = String.isBlank(size) ? '' : size.trim().removeEnd('.0');
            if (wanted == '') {
                FF_FitAdvisor.Advice advice = FF_FitAdvisor.recommend(p, line.product, null);
                if (String.isBlank(advice.recommendedSize)) {
                    // The advisor compares against the shopper's other shoes. With none on file, a
                    // pair of this same shoe that they bought before and kept is the best guide.
                    advice = sameShoeAgain(p, line.product);
                }
                if (String.isBlank(advice.recommendedSize)) {
                    line.needsSize = true;
                    line.problem = 'A size is needed for the ' + line.product.name + '. Sizes run from 6 to 12 in half sizes, and 13.';
                    return line;
                }
                wanted = advice.recommendedSize;
                line.sizeBasis = advice.basis;
                line.evidence = advice.evidence;
            } else {
                line.sizeBasis = 'chosen';
            }
            if (!FF_CustomerHistory.SIZES.contains(wanted)) {
                line.problem = 'Size ' + wanted + ' is not sold. Sizes run from 6 to 12 in half sizes, and 13.';
                return line;
            }
            line.size = wanted;
        } else {
            line.size = '';
            line.sizeBasis = '';
        }
        line.total = line.product.price * line.quantity;
        line.valid = true;
        return line;
    }

    public static List<String> productNames() {
        List<String> names = new List<String>();
        for (FF_CustomerHistory.Product pr : FF_CustomerHistory.CATALOG.values()) {
            names.add(pr.name);
        }
        return names;
    }

    public static String describe(Line line) {
        return line.quantity + ' x ' + line.product.name + (String.isBlank(line.size) ? '' : ', size ' + line.size) + ', $' + line.total.setScale(2);
    }
}
