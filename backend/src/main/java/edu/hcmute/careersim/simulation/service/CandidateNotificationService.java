package edu.hcmute.careersim.simulation.service;

import edu.hcmute.careersim.simulation.dto.CandidateNotificationContracts.*;

public interface CandidateNotificationService {
    NotificationPage list(long studentId, int limit);

    NotificationReadResult markRead(long studentId, long notificationId);

    NotificationReadAllResult markAllRead(long studentId);
}
