package com.uav.platform.support;

import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.function.Supplier;

/**
 * Test-only transaction helper so integration test fixture builders (which invoke DAOs directly
 * outside {@code @Service} boundaries) execute inside an explicit transaction without placing
 * {@code @Transactional} on the DAO layer.
 *
 * <p>{@link TestTxExecutionListener} binds the active test's {@link PlatformTransactionManager}
 * before each test instance/method so cached multi-context {@code @SpringBootTest} suites never
 * reuse a transaction manager from a different Spring {@code ApplicationContext}.
 */
@Component
public class TestTx {

    private static final ThreadLocal<TransactionTemplate> CURRENT = new ThreadLocal<>();
    private static volatile TransactionTemplate fallback;

    public TestTx(PlatformTransactionManager transactionManager) {
        fallback = new TransactionTemplate(transactionManager);
    }

    static void bind(PlatformTransactionManager transactionManager) {
        if (transactionManager == null) {
            CURRENT.remove();
            return;
        }
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        CURRENT.set(tx);
        fallback = tx;
    }

    static void clear() {
        CURRENT.remove();
    }

    private static TransactionTemplate activeTemplate() {
        TransactionTemplate tx = CURRENT.get();
        return tx != null ? tx : fallback;
    }

    public static void run(Runnable action) {
        TransactionTemplate tx = activeTemplate();
        if (tx == null) {
            action.run();
            return;
        }
        tx.executeWithoutResult(status -> action.run());
    }

    public static <T> T call(Supplier<T> action) {
        TransactionTemplate tx = activeTemplate();
        if (tx == null) {
            return action.get();
        }
        return tx.execute(status -> action.get());
    }
}
