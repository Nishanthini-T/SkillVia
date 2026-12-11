package skillvia.dto;

public class ApiErrorResponse {

    private String message;
    private String correlationId;

    public ApiErrorResponse(String message) {
        this.message = message;
    }

    public ApiErrorResponse(String message, String correlationId) {
        this.message = message;
        this.correlationId = correlationId;
    }

    public String getMessage() {
        return message;
    }

    public String getCorrelationId() { return correlationId; }
}
