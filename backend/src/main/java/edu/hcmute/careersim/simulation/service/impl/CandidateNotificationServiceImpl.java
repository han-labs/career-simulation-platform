package edu.hcmute.careersim.simulation.service.impl;

import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.dao.CandidateNotificationDao;
import edu.hcmute.careersim.simulation.dto.CandidateNotificationContracts.*;
import edu.hcmute.careersim.simulation.service.CandidateNotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CandidateNotificationServiceImpl implements CandidateNotificationService {
    private final ActorAccess actors;
    private final CandidateNotificationDao dao;

    @Override
    @Transactional(readOnly = true)
    public NotificationPage list(long studentId, int limit) {
        ActorAccess.requireRole(actors.requireId(studentId), "STUDENT");
        int bounded = Math.max(1, Math.min(limit, 100));
        return new NotificationPage(dao.list(studentId, bounded), dao.unreadCount(studentId));
    }

    @Override
    @Transactional
    public NotificationReadResult markRead(long studentId, long notificationId) {
        ActorAccess.requireRole(actors.lock(studentId), "STUDENT");
        NotificationItem updated = dao.markRead(studentId, notificationId);
        return new NotificationReadResult(updated, dao.unreadCount(studentId));
    }

    @Override
    @Transactional
    public NotificationReadAllResult markAllRead(long studentId) {
        ActorAccess.requireRole(actors.lock(studentId), "STUDENT");
        int updated = dao.markAllRead(studentId);
        return new NotificationReadAllResult(updated, 0L);
    }
}
