/** Agent action: hands a request the assistant cannot settle to the support team as a case. */
public without sharing class FF_OpenSupportCase {
    @InvocableMethod(label='Open Support Case' description='Opens a support case for the signed-in shopper so a person on the support team can review a request the assistant cannot approve, such as an exchange outside the return window.')
    public static List<Response> run(List<Request> requests) {
        List<Response> out = new List<Response>();
        for (Request req : requests) {
            Long startedAt = System.currentTimeMillis();
            Response r = new Response();
            r.created = false;
            try {
                FF_CustomerHistory.Profile p = FF_CustomerHistory.load(req.customerId, req.profileMode);
                Case c = new Case(
                    ContactId = p.contact.Id,
                    Origin = 'Web',
                    Status = 'New',
                    Subject = String.isBlank(req.subject) ? 'Request from the shopping assistant' : req.subject.abbreviate(200),
                    Description = 'Opened by the FootwearForce shopping assistant for the support team to review.\n' + (req.details == null ? '' : req.details)
                );
                insert c;
                r.created = true;
                r.caseNumber = [SELECT CaseNumber FROM Case WHERE Id = :c.Id].CaseNumber;
                r.message = 'Case ' + r.caseNumber + ' opened. The support team replies by email within one business day.';
            } catch (FF_CustomerHistory.FFException e) {
                r.message = e.getMessage();
            }
            FF_Turn.log(req.turnKey, 'open_support_case', startedAt, r);
            out.add(r);
        }
        return out;
    }

    public class Request {
        @InvocableVariable(required=true description='The signed-in customer id, for example C-10001.')
        public String customerId;
        @InvocableVariable(description='A one-time key the storefront sets for each message, used to record what this action did. Never taken from the conversation.')
        public String turnKey;
        @InvocableVariable(description='Which data the shopper\'s history is read from: unified (the default) or web_only. Set by the storefront, never taken from the conversation.')
        public String profileMode;
        @InvocableVariable(required=true description='A short subject line for the case.')
        public String subject;
        @InvocableVariable(description='What the shopper asked for and why the assistant could not settle it.')
        public String details;
    }
    public class Response {
        @InvocableVariable(description='True when the case was created.')
        public Boolean created;
        @InvocableVariable(description='The case number.')
        public String caseNumber;
        @InvocableVariable(description='What happened, in plain language.')
        public String message;
    }
}