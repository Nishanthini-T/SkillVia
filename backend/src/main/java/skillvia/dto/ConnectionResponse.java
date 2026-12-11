package skillvia.dto;

import java.time.OffsetDateTime;
import skillvia.entity.Connection;
import skillvia.entity.ConnectionStatus;

public record ConnectionResponse(Long connectionId, ConnectionStatus status, String requestMessage,
                                 OffsetDateTime requestedAt, OffsetDateTime respondedAt,
                                 OffsetDateTime connectedAt, ConnectionUserResponse sender,
                                 ConnectionUserResponse receiver) {
    public static ConnectionResponse from(Connection connection) {
        return new ConnectionResponse(connection.getConnectionId(), connection.getStatus(),
            connection.getRequestMessage(), connection.getRequestedAt(), connection.getRespondedAt(),
            connection.getConnectedAt(), ConnectionUserResponse.from(connection.getSender()),
            ConnectionUserResponse.from(connection.getReceiver()));
    }
}
