package com.marinarodriiphoto.backend.portfolio;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@ConditionalOnProperty(name = "portfolio.cleanup.enabled", havingValue = "true")
class PortfolioCleanupSchedule {
    private final PortfolioWorkspace workspace;

    PortfolioCleanupSchedule(PortfolioWorkspace workspace) {
        this.workspace = workspace;
    }

    @Scheduled(fixedDelayString = "${portfolio.cleanup.delay-ms:3600000}")
    void cleanExpiredMedia() {
        workspace.cleanExpiredMedia();
    }
}
