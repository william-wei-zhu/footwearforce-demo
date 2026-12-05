/**
 * A short-lived record of what the assistant's actions did for one message.
 *
 * The Agent API returns only the assistant's words. So that the storefront can draw cards from real
 * data, and show which actions ran and where their data came from, every action notes its own
 * result here under a one-time key that the storefront set for the message. Right after the reply the
 * storefront reads the note back with POST /services/apexrest/ff/turn, and the row is deleted as it
 * is read. The key is made by the storefront's server and reaches the actions as an agent variable,
 * never from what a shopper types.
 */
@RestResource(urlMapping='/ff/turn')
global without sharing class FF_Turn {
    private static final Pattern KEY_FORMAT = Pattern.compile('[0-9a-fA-F-]{36}');
    private static final Integer MAX_LENGTH = 32000;

    /** Notes one action's result. Never throws: a failed note must not break the action itself. */
    public static void log(String key, String action, Long startedAt, Object result) {
        if (String.isBlank(key) || !KEY_FORMAT.matcher(key.trim()).matches()) {
            return;
        }
        try {
            String entry = JSON.serialize(new Map<String, Object>{ 'action' => action, 'ms' => System.currentTimeMillis() - startedAt, 'out' => result }, true);
            List<Agent_Turn__c> rows = [SELECT Id, Steps__c FROM Agent_Turn__c WHERE Key__c = :key.trim() LIMIT 1 FOR UPDATE];
            Agent_Turn__c row = rows.isEmpty() ? new Agent_Turn__c(Key__c = key.trim()) : rows[0];
            String steps = String.isBlank(row.Steps__c) || row.Steps__c.length() <= 2 ? '[' + entry + ']' : row.Steps__c.removeEnd(']') + ',' + entry + ']';
            if (steps.length() > MAX_LENGTH) {
                return;
            }
            row.Steps__c = steps;
            upsert row;
        } catch (Exception e) {
            System.debug(LoggingLevel.WARN, 'Could not note the action: ' + e.getMessage());
        }
    }

    /** Body: {"key": "..."}. Answers {"steps": [...]} and deletes the note, along with any left unread for an hour. */
    @HttpPost
    global static void take() {
        RestContext.response.addHeader('Content-Type', 'application/json');
        String key;
        try {
            key = (String) ((Map<String, Object>) JSON.deserializeUntyped(RestContext.request.requestBody.toString())).get('key');
        } catch (Exception e) {
            key = null;
        }
        if (String.isBlank(key) || !KEY_FORMAT.matcher(key.trim()).matches()) {
            RestContext.response.statusCode = 400;
            RestContext.response.responseBody = Blob.valueOf('{"steps":[]}');
            return;
        }
        Datetime stale = Datetime.now().addHours(-1);
        String steps = '[]';
        List<Agent_Turn__c> rows = [SELECT Id, Key__c, Steps__c FROM Agent_Turn__c WHERE Key__c = :key.trim() OR CreatedDate < :stale LIMIT 200];
        for (Agent_Turn__c row : rows) {
            if (row.Key__c == key.trim() && String.isNotBlank(row.Steps__c)) {
                steps = row.Steps__c;
            }
        }
        delete rows;
        RestContext.response.responseBody = Blob.valueOf('{"steps":' + steps + '}');
    }
}
