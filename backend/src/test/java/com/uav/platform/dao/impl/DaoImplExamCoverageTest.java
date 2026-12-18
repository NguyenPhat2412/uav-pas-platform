package com.uav.platform.dao.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.uav.platform.dto.record.IdCountRow;
import com.uav.platform.entity.Station;
import com.uav.platform.entity.TrainingLesson;

import jakarta.persistence.EntityManager;
import jakarta.persistence.Tuple;

import org.hibernate.Session;
import org.hibernate.query.NativeQuery;
import org.hibernate.query.Query;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

@ExtendWith(MockitoExtension.class)
class DaoImplExamCoverageTest {

    @Mock private EntityManager entityManager;
    @Mock private Session session;

    private StationDaoImpl stationDao;
    private TrainingLessonDaoImpl trainingLessonDao;

    @BeforeEach
    void setUp() {
        stationDao = new StationDaoImpl(entityManager);
        trainingLessonDao = new TrainingLessonDaoImpl(entityManager);
    }

    @Test
    @SuppressWarnings("unchecked")
    void stationDao_existsByCodeAndFindByCode() {
        when(entityManager.unwrap(Session.class)).thenReturn(session);
        Query<Integer> existsQuery = mock(Query.class);
        when(session.createQuery(anyString(), eq(Integer.class))).thenReturn(existsQuery);
        when(existsQuery.setParameter("code", "ST-01")).thenReturn(existsQuery);
        when(existsQuery.setParameter("code", "ST-99")).thenReturn(existsQuery);
        when(existsQuery.setMaxResults(1)).thenReturn(existsQuery);
        when(existsQuery.getResultList()).thenReturn(List.of(1), List.of());

        assertThat(stationDao.existsByCode("ST-01")).isTrue();
        assertThat(stationDao.existsByCode("ST-99")).isFalse();

        Station station = new Station();
        station.setId(5L);
        Query<Station> findQuery = mock(Query.class);
        when(session.createQuery(anyString(), eq(Station.class))).thenReturn(findQuery);
        when(findQuery.setParameter("code", "ST-01")).thenReturn(findQuery);
        when(findQuery.setParameter("code", "ST-99")).thenReturn(findQuery);
        when(findQuery.uniqueResultOptional()).thenReturn(Optional.of(station), Optional.empty());

        assertThat(stationDao.findByCode("ST-01")).contains(station);
        assertThat(stationDao.findByCode("ST-99")).isEmpty();
    }

    @Test
    @SuppressWarnings("unchecked")
    void stationDao_hasReferences_coversBooleanNumberAndOtherResults() {
        when(entityManager.unwrap(Session.class)).thenReturn(session);
        NativeQuery<Object> nativeQuery = mock(NativeQuery.class);
        when(session.createNativeQuery(anyString(), eq(Object.class))).thenReturn(nativeQuery);
        when(nativeQuery.setParameter("id", 7L)).thenReturn(nativeQuery);
        when(nativeQuery.getSingleResult())
                .thenReturn(Boolean.TRUE, Boolean.FALSE, 1, 0, 2L, null, "unexpected");

        assertThat(stationDao.hasReferences(7L)).isTrue();
        assertThat(stationDao.hasReferences(7L)).isFalse();
        assertThat(stationDao.hasReferences(7L)).isTrue();
        assertThat(stationDao.hasReferences(7L)).isFalse();
        assertThat(stationDao.hasReferences(7L)).isTrue();
        assertThat(stationDao.hasReferences(7L)).isFalse();
        assertThat(stationDao.hasReferences(7L)).isFalse();
    }

    @Test
    @SuppressWarnings("unchecked")
    void trainingLessonDao_findersAndEmptyGuards() {
        assertThat(trainingLessonDao.findByDocumentIdInAndActiveTrueOrderBySortOrderAscIdAsc(null))
                .isEmpty();
        assertThat(
                        trainingLessonDao.findByDocumentIdInAndActiveTrueOrderBySortOrderAscIdAsc(
                                List.of()))
                .isEmpty();
        assertThat(trainingLessonDao.countResources(null)).isEmpty();
        assertThat(trainingLessonDao.countResources(List.of())).isEmpty();
        verifyNoInteractions(session);

        when(entityManager.unwrap(Session.class)).thenReturn(session);
        TrainingLesson lesson = new TrainingLesson();
        lesson.setId(11L);
        Query<TrainingLesson> query = mock(Query.class);
        when(session.createQuery(anyString(), eq(TrainingLesson.class))).thenReturn(query);
        when(query.setParameter("documentId", 3L)).thenReturn(query);
        when(query.setParameter("documentIds", List.of(3L, 4L))).thenReturn(query);
        when(query.getResultList()).thenReturn(List.of(lesson));

        assertThat(trainingLessonDao.findByDocumentIdOrderBySortOrderAscIdAsc(3L))
                .containsExactly(lesson);
        assertThat(trainingLessonDao.findByDocumentIdAndActiveTrueOrderBySortOrderAscIdAsc(3L))
                .containsExactly(lesson);
        assertThat(
                        trainingLessonDao.findByDocumentIdInAndActiveTrueOrderBySortOrderAscIdAsc(
                                List.of(3L, 4L)))
                .containsExactly(lesson);
    }

    @Test
    @SuppressWarnings("unchecked")
    void trainingLessonDao_countResources_mapsTuplesToIdCountRows() {
        when(entityManager.unwrap(Session.class)).thenReturn(session);
        NativeQuery<Tuple> nativeQuery = mock(NativeQuery.class);
        Tuple first = mock(Tuple.class);
        Tuple second = mock(Tuple.class);
        when(first.get(0)).thenReturn(10L);
        when(first.get(1)).thenReturn(4);
        when(second.get(0)).thenReturn(20);
        when(second.get(1)).thenReturn(2L);

        when(session.createNativeQuery(anyString(), eq(Tuple.class))).thenReturn(nativeQuery);
        when(nativeQuery.setParameter("lessonIds", List.of(10L, 20L))).thenReturn(nativeQuery);
        when(nativeQuery.getResultList()).thenReturn(List.of(first, second));

        List<IdCountRow> rows = trainingLessonDao.countResources(List.of(10L, 20L));

        assertThat(rows).containsExactly(new IdCountRow(10L, 4L), new IdCountRow(20L, 2L));
        verify(nativeQuery).setParameter("lessonIds", List.of(10L, 20L));
    }
}
