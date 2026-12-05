package com.uav.platform.support;

import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.function.Supplier;

/**
 * Test-only transaction helper so integration test fixture builders (which invoke DAOs directly
 * outside {@code @Service} boundaries) execute inside an explicit transaction without placing
 * {@code @Transactional} on the DAO layer.
 */
@Component
public class TestTx {

    private static volatile TransactionTemplate template;

    public TestTx(PlatformTransactionManager transactionManager) {
        template = new TransactionTemplate(transactionManager);
    }

    public static void run(Runnable action) {
        TransactionTemplate tx = template;
        if (tx == null) {
            action.run();
            return;
        }
        tx.executeWithoutResult(status -> action.run());
    }

    public static <T> T call(Supplier<T> action) {
        TransactionTemplate tx = template;
        if (tx == null) {
            return action.get();
        }
        return tx.execute(status -> action.get());
    }
}
