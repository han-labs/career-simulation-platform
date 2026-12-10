package edu.hcmute.careersim.enterprise.service;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.enterprise.dao.CompanyFollowDao;
import edu.hcmute.careersim.enterprise.dto.CompanyFollowContracts.FollowedCompany;
import edu.hcmute.careersim.enterprise.service.impl.CompanyFollowServiceImpl;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.access.ActorAccess.Actor;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class CompanyFollowServiceTest {
    private static final Actor STUDENT =
            new Actor(7L, "s@example.test", "Student", "STUDENT", 0L, 0L);
    private static final Actor ENTERPRISE =
            new Actor(8L, "hr@example.test", "HR", "ENTERPRISE", 0L, 0L);

    @Test
    void studentFollowIsIdempotentEnforces100CapAndRejectsUnverifiedEnterprises() {
        var actors = mock(ActorAccess.class);
        var dao = mock(CompanyFollowDao.class);
        var service = new CompanyFollowServiceImpl(actors, dao);

        when(actors.lock(7L)).thenReturn(STUDENT);
        when(actors.requireId(7L)).thenReturn(STUDENT);
        when(dao.isFollowed(7L, 3L)).thenReturn(true);

        // Idempotent when already following (never touches count or insert)
        service.set(7L, 3L, true);
        verify(dao, never()).followedCount(anyLong());
        verify(dao, never()).followVerified(anyLong(), anyLong());

        // Cap of 100 follows enforced
        when(dao.isFollowed(7L, 4L)).thenReturn(false);
        when(dao.followedCount(7L)).thenReturn(100);
        assertThatThrownBy(() -> service.set(7L, 4L, true))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("100");

        // Nonexistent or unverified enterprise rejected with NotFoundException
        when(dao.followedCount(7L)).thenReturn(2);
        when(dao.followVerified(7L, 999L)).thenReturn(false);
        when(dao.isFollowed(7L, 999L)).thenReturn(false);
        assertThatThrownBy(() -> service.set(7L, 999L, true)).isInstanceOf(NotFoundException.class);

        // Unfollow delegates cleanly and list delegates to DAO
        service.set(7L, 3L, false);
        verify(dao).unfollow(7L, 3L);

        var row =
                new FollowedCompany(
                        "3",
                        "VietCloud Systems",
                        "Cloud Infrastructure & SaaS",
                        "180–250 employees",
                        "District 7, Ho Chi Minh City, Vietnam",
                        "https://vietcloud.example.vn",
                        false,
                        null,
                        2L,
                        Instant.parse("2026-12-10T11:30:00Z"));
        when(dao.list(7L)).thenReturn(List.of(row));
        assertThat(service.list(7L)).containsExactly(row);
    }

    @Test
    void nonStudentActorIsRejectedBeforeFollowReadsOrWrites() {
        var actors = mock(ActorAccess.class);
        var dao = mock(CompanyFollowDao.class);
        var service = new CompanyFollowServiceImpl(actors, dao);

        when(actors.requireId(8L)).thenReturn(ENTERPRISE);
        when(actors.lock(8L)).thenReturn(ENTERPRISE);

        assertThatThrownBy(() -> service.list(8L))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
        assertThatThrownBy(() -> service.set(8L, 3L, true))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
        verifyNoInteractions(dao);
    }
}
