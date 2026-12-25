package com.labdesk.service;

import com.labdesk.common.BusinessException;
import com.labdesk.domain.Category;
import com.labdesk.domain.Equipment;
import com.labdesk.domain.EquipmentStatus;
import com.labdesk.dto.Dtos.CategoryRequest;
import com.labdesk.dto.Dtos.CategoryView;
import com.labdesk.dto.Dtos.EquipmentRequest;
import com.labdesk.dto.Dtos.EquipmentStatusRequest;
import com.labdesk.dto.Dtos.EquipmentView;
import com.labdesk.repository.CategoryRepository;
import com.labdesk.repository.EquipmentRepository;
import com.labdesk.repository.ReservationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
public class EquipmentService {
    private final EquipmentRepository equipmentRepository;
    private final CategoryRepository categoryRepository;
    private final ReservationRepository reservationRepository;
    private final AuditService auditService;

    public EquipmentService(
            EquipmentRepository equipmentRepository,
            CategoryRepository categoryRepository,
            ReservationRepository reservationRepository,
            AuditService auditService
    ) {
        this.equipmentRepository = equipmentRepository;
        this.categoryRepository = categoryRepository;
        this.reservationRepository = reservationRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<EquipmentView> search(EquipmentStatus status, Long categoryId, String keyword) {
        String normalized = keyword == null || keyword.isBlank() ? null : keyword.trim();
        return equipmentRepository.search(status, categoryId, normalized).stream().map(EquipmentService::toView).toList();
    }

    @Transactional(readOnly = true)
    public EquipmentView get(Long id) {
        return toView(requireEquipment(id));
    }

    @Transactional
    public EquipmentView create(EquipmentRequest request, String actor) {
        String assetCode = normalizeCode(request.assetCode());
        if (equipmentRepository.existsByAssetCodeIgnoreCase(assetCode)) {
            throw BusinessException.conflict("ASSET_CODE_EXISTS", "资产编号已存在");
        }
        Equipment equipment = new Equipment();
        equipment.setOperationalStatus(EquipmentStatus.AVAILABLE);
        apply(equipment, request, assetCode);
        equipmentRepository.save(equipment);
        auditService.record(actor, "CREATE_EQUIPMENT", "EQUIPMENT", equipment.getId(),
                "新增设备 " + equipment.getAssetCode() + " " + equipment.getName());
        return toView(equipment);
    }

    @Transactional
    public EquipmentView update(Long id, EquipmentRequest request, String actor) {
        Equipment equipment = requireEquipment(id);
        String assetCode = normalizeCode(request.assetCode());
        if (equipmentRepository.existsByAssetCodeIgnoreCaseAndIdNot(assetCode, id)) {
            throw BusinessException.conflict("ASSET_CODE_EXISTS", "资产编号已被其他设备使用");
        }
        apply(equipment, request, assetCode);
        auditService.record(actor, "UPDATE_EQUIPMENT", "EQUIPMENT", equipment.getId(),
                "更新设备资料 " + equipment.getAssetCode());
        return toView(equipment);
    }

    @Transactional
    public EquipmentView changeStatus(Long id, EquipmentStatusRequest request, String actor) {
        Equipment equipment = equipmentRepository.findByIdForUpdate(id)
                .orElseThrow(() -> BusinessException.notFound("EQUIPMENT_NOT_FOUND", "设备不存在"));
        EquipmentStatus target = request.status();
        EquipmentStatus current = equipment.getOperationalStatus();
        if (target == current) {
            return toView(equipment);
        }
        if (target == EquipmentStatus.MAINTENANCE || current == EquipmentStatus.MAINTENANCE) {
            throw BusinessException.conflict("MAINTENANCE_WORKFLOW_REQUIRED",
                    "维修状态必须通过故障工单的“开始维修”和“完成维修”流转");
        }
        if (target == EquipmentStatus.RETIRED) {
            long active = reservationRepository.countByEquipmentIdAndStatusIn(id, ReservationPolicy.BLOCKING_STATUSES);
            if (active > 0) {
                throw BusinessException.conflict("EQUIPMENT_HAS_ACTIVE_RESERVATIONS",
                        "该设备仍有待审批、已批准或使用中的预约，不能停用");
            }
        }
        equipment.setOperationalStatus(target);
        auditService.record(actor, "CHANGE_EQUIPMENT_STATUS", "EQUIPMENT", equipment.getId(),
                equipment.getAssetCode() + "：" + current + " → " + target);
        return toView(equipment);
    }

    @Transactional(readOnly = true)
    public List<CategoryView> categories() {
        return categoryRepository.findAllByOrderByNameAsc().stream()
                .map(category -> new CategoryView(category.getId(), category.getName(), category.getDescription()))
                .toList();
    }

    @Transactional
    public CategoryView createCategory(CategoryRequest request, String actor) {
        String name = request.name().trim();
        if (categoryRepository.existsByNameIgnoreCase(name)) {
            throw BusinessException.conflict("CATEGORY_EXISTS", "分类名称已存在");
        }
        Category category = new Category();
        category.setName(name);
        category.setDescription(clean(request.description()));
        categoryRepository.save(category);
        auditService.record(actor, "CREATE_CATEGORY", "CATEGORY", category.getId(), "新增设备分类 " + name);
        return new CategoryView(category.getId(), category.getName(), category.getDescription());
    }

    private void apply(Equipment equipment, EquipmentRequest request, String assetCode) {
        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> BusinessException.notFound("CATEGORY_NOT_FOUND", "设备分类不存在"));
        equipment.setAssetCode(assetCode);
        equipment.setName(request.name().trim());
        equipment.setCategory(category);
        equipment.setBrandModel(request.brandModel().trim());
        equipment.setLocation(request.location().trim());
        equipment.setDescription(clean(request.description()));
        equipment.setMaxDurationMinutes(request.maxDurationMinutes());
    }

    private Equipment requireEquipment(Long id) {
        return equipmentRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("EQUIPMENT_NOT_FOUND", "设备不存在"));
    }

    public static EquipmentView toView(Equipment equipment) {
        return new EquipmentView(
                equipment.getId(),
                equipment.getAssetCode(),
                equipment.getName(),
                equipment.getCategory().getId(),
                equipment.getCategory().getName(),
                equipment.getBrandModel(),
                equipment.getLocation(),
                equipment.getDescription(),
                equipment.getOperationalStatus(),
                equipment.getMaxDurationMinutes()
        );
    }

    private static String normalizeCode(String value) {
        return value.trim().toUpperCase(Locale.ROOT);
    }

    private static String clean(String value) {
        return value == null || value.isBlank() ? "" : value.trim();
    }
}
