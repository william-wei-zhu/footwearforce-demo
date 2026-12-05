/**
 * Works out which size a shopper should take in a product, from what they kept and what they sent
 * back across the website and the stores.
 *
 * Waterproof shoes have a sealed membrane and fit snugger, so the strongest evidence for a
 * waterproof shoe is the size the shopper kept in another waterproof shoe.
 */
public without sharing class FF_FitAdvisor {
    public class Advice {
        public String recommendedSize;
        public String basis; // 'history' when the shopper's own purchases decide it, 'general' otherwise
        public String evidence;
    }

    public static Advice recommend(FF_CustomerHistory.Profile p, FF_CustomerHistory.Product target, String currentSize) {
        Advice a = new Advice();
        List<String> lines = new List<String>();
        Decimal waterproofKept;
        Decimal regularKept;

        // Group what the shopper did with every other sized product.
        Map<String, List<FF_CustomerHistory.Purchase>> bySku = new Map<String, List<FF_CustomerHistory.Purchase>>();
        for (FF_CustomerHistory.Purchase x : p.purchases) {
            FF_CustomerHistory.Product pr = FF_CustomerHistory.CATALOG.get(x.sku);
            if (pr == null || !pr.sized || x.sku == target.sku || String.isBlank(x.size)) {
                continue;
            }
            if (!bySku.containsKey(x.sku)) {
                bySku.put(x.sku, new List<FF_CustomerHistory.Purchase>());
            }
            bySku.get(x.sku).add(x);
        }
        for (String sku : bySku.keySet()) {
            FF_CustomerHistory.Product pr = FF_CustomerHistory.CATALOG.get(sku);
            Map<String, Integer> kept = new Map<String, Integer>();
            Set<String> channels = new Set<String>();
            List<String> sentBack = new List<String>();
            for (FF_CustomerHistory.Purchase x : bySku.get(sku)) {
                if (x.returned) {
                    sentBack.add('returned size ' + x.size + (String.isBlank(x.returnReason) ? '' : ' (' + x.returnReason.toLowerCase() + ')'));
                } else {
                    kept.put(x.size, (kept.containsKey(x.size) ? kept.get(x.size) : 0) + 1);
                    channels.add(x.channel == 'Store' ? 'in a store' : 'online');
                }
            }
            String keptSize;
            for (String s : kept.keySet()) {
                if (keptSize == null || kept.get(s) > kept.get(keptSize)) {
                    keptSize = s;
                }
            }
            String line = pr.name + (pr.waterproof ? ' (waterproof)' : ' (not waterproof, roomier fit)') + ': ';
            List<String> parts = new List<String>(sentBack);
            if (keptSize != null) {
                Integer n = kept.get(keptSize);
                parts.add('kept size ' + keptSize + (n > 1 ? ' in ' + n + ' pairs' : '') + ', bought ' + String.join(new List<String>(channels), ' and '));
                if (pr.waterproof) {
                    waterproofKept = Decimal.valueOf(keptSize);
                } else {
                    regularKept = Decimal.valueOf(keptSize);
                }
            }
            lines.add(line + String.join(parts, ', then ') + '.');
        }

        Decimal pick;
        if (target.waterproof && waterproofKept != null) {
            pick = waterproofKept;
            a.basis = 'history';
            lines.add('The ' + target.name + ' is waterproof too, so it fits like the other waterproof shoe.');
        } else if (!target.waterproof && regularKept != null) {
            pick = regularKept;
            a.basis = 'history';
        } else if (target.waterproof && regularKept != null) {
            pick = regularKept + 0.5;
            a.basis = 'history';
            lines.add('The ' + target.name + ' is waterproof and fits snugger than a regular shoe, so half a size up.');
        } else if (!target.waterproof && waterproofKept != null) {
            pick = waterproofKept - 0.5;
            a.basis = 'history';
            lines.add('The ' + target.name + ' has a roomier fit than a waterproof shoe, so half a size down.');
        } else if (String.isNotBlank(currentSize) && currentSize.trim().isNumeric() || isDecimal(currentSize)) {
            pick = Decimal.valueOf(currentSize.trim()) + (target.waterproof ? 0.5 : 0);
            a.basis = 'general';
            lines.add('No other shoe purchases on file. ' + (target.waterproof
                ? 'General guidance: waterproof shoes fit snug, and many runners go half a size up.'
                : 'General guidance: this shoe runs true to size.'));
        } else {
            a.basis = 'general';
            lines.add('No shoe purchases on file to compare against.');
        }
        a.recommendedSize = pick == null ? '' : pick.stripTrailingZeros().toPlainString();
        a.evidence = String.join(lines, ' ');
        return a;
    }

    private static Boolean isDecimal(String s) {
        return String.isNotBlank(s) && Pattern.matches('\\d{1,2}(\\.5)?', s.trim());
    }
}
