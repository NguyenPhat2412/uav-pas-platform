package com.uav.platform.support;

import org.springframework.test.context.TestContext;
import org.springframework.test.context.TestExecutionListener;
import org.springframework.transaction.PlatformTransactionManager;

/**
 * Automatically binds {@link TestTx} to the active test's {@link PlatformTransactionManager} so
 * tests running against cached Spring {@code ApplicationContext}s always commit fixture DAO writes
 * against their own {@code EntityManagerFactory}.
 */
public class TestTxExecutionListener implements TestExecutionListener {

    @Override
    public void prepareTestInstance(TestContext testContext) {
        bindFrom(testContext);
    }

    @Override
    public void beforeTestMethod(TestContext testContext) {
        bindFrom(testContext);
    }

    @Override
    public void afterTestClass(TestContext testContext) {
        TestTx.clear();
    }

    private static void bindFrom(TestContext testContext) {
        PlatformTransactionManager txManager =
                testContext
                        .getApplicationContext()
                        .getBeanProvider(PlatformTransactionManager.class)
                        .getIfAvailable();
        TestTx.bind(txManager);
    }
}
