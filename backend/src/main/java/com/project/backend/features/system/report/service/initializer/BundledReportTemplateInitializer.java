package com.project.backend.features.system.report.service.initializer;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import com.project.backend.app.storage.service.StorageService;
import com.project.backend.features.system.report.service.builder.ReportTemplateKeyBuilder;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
@ConditionalOnProperty(
        prefix = "app.report.init",
        name = "enabled",
        havingValue = "true"
)
public class BundledReportTemplateInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(
            BundledReportTemplateInitializer.class
    );

    private static final List<TemplateDefinition> BUNDLED_TEMPLATES = List.of(
            TemplateDefinition.sameName("monthly_pay_slip.jrxml"),
            TemplateDefinition.sameName("daily_pay_slip.jrxml"),
            TemplateDefinition.sameName("monthly_invoice_pattern_1.jrxml"),
            TemplateDefinition.sameName("monthly_invoice_pattern_2.jrxml"),
            TemplateDefinition.sameName("monthly_invoice_pattern_3.jrxml"),
            TemplateDefinition.sameName("monthly_order_form.jrxml"),
            new TemplateDefinition(
                    "daily_work_order_v2.jrxml",
                    "daily_work_order.jrxml"
            ),
            TemplateDefinition.sameName("envelope_naga3.jrxml"),
            TemplateDefinition.sameName("envelope_kaku2.jrxml"),
            TemplateDefinition.sameName("monthly_labor_cost_list.xlsx")
    );

    private final StorageService storageService;
    private final ReportTemplateKeyBuilder keyBuilder;

    @Value("${app.report.init.overwrite-existing:false}")
    private boolean overwriteExisting;

    @Override
    public void run(ApplicationArguments args) {
        for (TemplateDefinition definition : BUNDLED_TEMPLATES) {
            initializeIfMissing(definition);
        }
    }

    private void initializeIfMissing(TemplateDefinition definition) {
        String storageKey = keyBuilder.build(definition.storageFileName());

        if (storageService.exists(storageKey) && !overwriteExisting) {
            log.info(
                    "Bundled report template already exists. key={}",
                    storageKey
            );
            return;
        }

        ClassPathResource resource = new ClassPathResource(
                "reports/" + definition.classpathFileName()
        );

        if (!resource.exists()) {
            throw new IllegalStateException(
                    "Bundled report template is missing. fileName="
                            + definition.classpathFileName()
            );
        }

        try (var inputStream = resource.getInputStream()) {
            storageService.save(
                    storageKey,
                    inputStream,
                    resource.contentLength(),
                    contentType(definition.storageFileName())
            );
            log.info(
                    "Bundled report template {}. key={}",
                    overwriteExisting ? "synchronized" : "initialized",
                    storageKey
            );
        } catch (Exception e) {
            throw new IllegalStateException(
                    "Bundled report template initialization failed. key="
                            + storageKey,
                    e
            );
        }
    }

    private String contentType(String fileName) {
        if (fileName.toLowerCase().endsWith(".xlsx")) {
            return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        }
        return "application/xml";
    }

    private record TemplateDefinition(
            String storageFileName,
            String classpathFileName
    ) {
        private static TemplateDefinition sameName(String fileName) {
            return new TemplateDefinition(fileName, fileName);
        }
    }
}
