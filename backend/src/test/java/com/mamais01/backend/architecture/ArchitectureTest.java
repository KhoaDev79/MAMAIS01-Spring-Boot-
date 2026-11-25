package com.mamais01.backend.architecture;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.CompositeArchRule;

import java.util.List;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

/**
 * Quy tắc kiến trúc theo module nghiệp vụ (D1, D2), kiểm tra tự động mỗi lần chạy test / CI.
 *
 * Áp dụng cho các module MỚI (user, catalog, inventory, order, coupon, common). Code cũ trong các package
 * controller / service / repository / model được chuyển dần sang module khi được nâng cấp.
 */
@AnalyzeClasses(packages = "com.mamais01.backend", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureTest {

    private static final String BASE = "com.mamais01.backend.";
    private static final List<String> MODULES = List.of("user", "catalog", "inventory", "order", "coupon", "promotion");

    /** D2: module khác chỉ được dùng module X qua service; repository của X là nội bộ. */
    @ArchTest
    static final ArchRule repositoryLaNoiBoCuaModule = CompositeArchRule.of(MODULES.stream()
            .map(m -> noClasses().that().resideOutsideOfPackage(BASE + m + "..")
                    .should().dependOnClassesThat().resideInAPackage(BASE + m + ".repository..")
                    .because("module " + m + " chỉ được truy cập qua service của nó")
                    .allowEmptyShould(true))
            .map(ArchRule.class::cast)
            .toList());

    /** Controller trong module mới không truy cập repository trực tiếp, phải qua service. */
    @ArchTest
    static final ArchRule controllerKhongGoiRepository = noClasses()
            .that().resideInAnyPackage(MODULES.stream().map(m -> BASE + m + "..").toArray(String[]::new))
            .and().haveSimpleNameEndingWith("Controller")
            .should().dependOnClassesThat().resideInAPackage("..repository..")
            .because("controller chỉ gọi service; giao dịch và nghiệp vụ nằm ở service")
            .allowEmptyShould(true);

    /** Module dùng chung không phụ thuộc module nghiệp vụ. */
    @ArchTest
    static final ArchRule commonKhongPhuThuocModuleNghiepVu = noClasses()
            .that().resideInAPackage(BASE + "common..")
            .should().dependOnClassesThat().resideInAnyPackage(
                    MODULES.stream().map(m -> BASE + m + "..").toArray(String[]::new))
            .allowEmptyShould(true);

    /** Entity JPA không được trả thẳng ra API: controller của module mới không dùng entity, chỉ dùng DTO (D3). */
    @ArchTest
    static final ArchRule controllerKhongTraEntity = noClasses()
            .that().resideInAnyPackage(MODULES.stream().map(m -> BASE + m + "..").toArray(String[]::new))
            .and().haveSimpleNameEndingWith("Controller")
            .should().dependOnClassesThat().areAnnotatedWith("jakarta.persistence.Entity")
            .because("API trả DTO để giữ nguyên JSON khi đổi cấu trúc bảng")
            .allowEmptyShould(true);
}
