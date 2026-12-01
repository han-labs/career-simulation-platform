package edu.hcmute.careersim.simulation.domain;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.common.exception.*;
import edu.hcmute.careersim.simulation.dto.RecruitmentContracts.Draft;
import java.util.LinkedHashMap;
import java.util.Set;

public final class RecruitmentPolicy {
    public static final int LIMIT = 20;
    public static final String COMPLETION = "COMPLETION_SHARE";
    public static final String CONTACT = "RECRUITMENT_CONTACT";
    public static final String OUTSIDE =
            "Some participant information cannot be shared under the current authorization.";
    public static final String NO_CONTACT =
            "Recruitment invitation cannot be sent because the required participant authorization is not available.";
    public static final String SAVE_FAILED =
            "Recruitment invitation could not be sent. Please try again later.";
    public static final String DELIVERY_FAILED =
            "The recruitment invitation could not be delivered. Please try again later.";

    private RecruitmentPolicy() {}

    public static void fields(JsonNode node, String... allowed) {
        if (node == null || !node.isObject()) throw new ApiException(ErrorCode.BAD_REQUEST);
        var names = Set.of(allowed);
        for (var keys = node.fieldNames(); keys.hasNext(); ) {
            if (!names.contains(keys.next()))
                throw new ApiException(ErrorCode.BAD_REQUEST, OUTSIDE);
        }
    }

    public static Draft draft(JsonNode node) {
        fields(node, "title", "body", "nextStep");
        var errors = new LinkedHashMap<String, String>();
        var title = text(node, "title", 160, errors);
        var body = text(node, "body", 3000, errors);
        var nextStep = text(node, "nextStep", 1000, errors);
        if (!errors.isEmpty())
            throw new DomainValidationException("Review the invitation fields.", errors);
        return new Draft(title, body, nextStep);
    }

    private static String text(
            JsonNode node, String field, int max, java.util.Map<String, String> errors) {
        var raw = node.path(field);
        String value = raw.isTextual() ? raw.asText().strip() : "";
        if (value.isEmpty()) errors.put(field, "Enter a value for this field.");
        else if (value.length() > max || value.indexOf(0) >= 0)
            errors.put(field, "This field contains invalid text or is too long.");
        return value;
    }
}
