package com.striver.dsatracker.service;

import com.striver.dsatracker.repository.SheetQuestionRepository;
import com.striver.dsatracker.repository.SheetQuestionRepository.SheetQuestionLight;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class CatalogueCacheService {

    private final SheetQuestionRepository sheetQuestionRepository;
    private volatile List<SheetQuestionLight> cachedAll;
    private volatile Map<Long, List<SheetQuestionLight>> cachedBySheet;

    public CatalogueCacheService(SheetQuestionRepository sheetQuestionRepository) {
        this.sheetQuestionRepository = sheetQuestionRepository;
    }

    @Transactional(readOnly = true)
    public List<SheetQuestionLight> getAll() {
        List<SheetQuestionLight> current = cachedAll;
        if (current == null || current.isEmpty()) {
            synchronized (this) {
                current = cachedAll;
                if (current == null || current.isEmpty()) {
                    current = List.copyOf(sheetQuestionRepository.findAllLight());
                    cachedBySheet = current.stream().collect(Collectors.groupingBy(SheetQuestionLight::sheetId));
                    cachedAll = current;
                }
            }
        }
        return current;
    }

    @Transactional(readOnly = true)
    public List<SheetQuestionLight> getBySheetId(Long sheetId) {
        if (sheetId == null) return getAll();
        getAll();
        return cachedBySheet.getOrDefault(sheetId, List.of());
    }

    public void evict() {
        cachedAll = null;
        cachedBySheet = null;
    }
}
