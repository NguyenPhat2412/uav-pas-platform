package com.uav.platform.dao;

import com.uav.platform.dao.base.IGenericDao;
import com.uav.platform.dto.record.IdCountRow;
import com.uav.platform.entity.TrainingLesson;

import java.util.Collection;
import java.util.List;

public interface ITrainingLessonDao extends IGenericDao<Long, TrainingLesson> {
    List<TrainingLesson> findByDocumentIdOrderBySortOrderAscIdAsc(Long documentId);

    List<TrainingLesson> findByDocumentIdAndActiveTrueOrderBySortOrderAscIdAsc(Long documentId);

    List<TrainingLesson> findByDocumentIdInAndActiveTrueOrderBySortOrderAscIdAsc(
            Collection<Long> documentIds);

    List<IdCountRow> countResources(Collection<Long> lessonIds);
}
