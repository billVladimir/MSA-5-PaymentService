# Задание 2. Таблица переходов State Machine

## Состояния платежа

| Состояние | Описание |
|---|---|
| `CREATED` | Платёж создан, запись инициализирована в Payment Service |
| `FUNDS_DEBITED` | Средства списаны со счёта клиента |
| `FRAUD_CHECK_IN_PROGRESS` | Антифрод-проверка запущена, ожидание результата от FraudCheck Service |
| `MANUAL_REVIEW_PENDING` | Транзакция направлена на ручную проверку оператору (ожидание до 20 минут) |
| `APPROVED` | Антифрод-проверка пройдена, платёж одобрен к проведению |
| `REJECTED` | Антифрод-проверка отклонила транзакцию |
| `FUNDS_TRANSFERRED` | Средства переведены контрагенту |
| `REFUNDING` | Возврат средств клиенту в процессе |
| `SUCCESS` | Платёж успешно завершён (терминальное состояние) |
| `CANCELLED` | Платёж отменён, средства возвращены клиенту (терминальное состояние) |

## Таблица переходов

| Исходное состояние | Переходное состояние | Событие |
|---|---|---|
| - | `CREATED` | `PAYMENT_INITIATED` - пользователь оформил заказ и инициировал платёж |
| `CREATED` | `FUNDS_DEBITED` | `DEBIT_SUCCESS` - средства успешно списаны со счёта клиента |
| `CREATED` | `CANCELLED` | `DEBIT_FAILED` - ошибка при списании средств; выполняется компенсация `CANCEL_PAYMENT` |
| `FUNDS_DEBITED` | `FRAUD_CHECK_IN_PROGRESS` | `FRAUD_CHECK_STARTED` - запущена антифрод-проверка через FraudCheck Service |
| `FRAUD_CHECK_IN_PROGRESS` | `APPROVED` | `FRAUD_CHECK_APPROVED` - антифрод-система вернула разрешение |
| `FRAUD_CHECK_IN_PROGRESS` | `REJECTED` | `FRAUD_CHECK_REJECTED` - антифрод-система вернула запрет |
| `FRAUD_CHECK_IN_PROGRESS` | `MANUAL_REVIEW_PENDING` | `MANUAL_REVIEW_REQUIRED` - антифрод-система направила транзакцию на ручную проверку оператору |
| `MANUAL_REVIEW_PENDING` | `APPROVED` | `MANUAL_REVIEW_APPROVED` - оператор одобрил транзакцию по результатам ручной проверки |
| `MANUAL_REVIEW_PENDING` | `REJECTED` | `MANUAL_REVIEW_REJECTED` - оператор отклонил транзакцию по результатам ручной проверки |
| `MANUAL_REVIEW_PENDING` | `APPROVED` | `CUT_OFF_TIME_EXPIRED` - истёк таймер ожидания ответа; транзакция разрешена по умолчанию |
| `APPROVED` | `FUNDS_TRANSFERRED` | `TRANSFER_SUCCESS` - средства успешно переведены контрагенту |
| `FUNDS_TRANSFERRED` | `SUCCESS` | `CLIENT_NOTIFIED` - клиент уведомлён об успешном завершении платежа |
| `REJECTED` | `REFUNDING` | `REFUND_INITIATED` - инициирован автоматический возврат средств клиенту |
| `REFUNDING` | `CANCELLED` | `REFUND_SUCCESS` - средства возвращены клиенту; выполняется компенсация `CANCEL_PAYMENT`, отправляются уведомления клиенту и в службу безопасности |

## Диаграмма переходов

```mermaid
stateDiagram-v2
    [*] --> CREATED : PAYMENT_INITIATED

    CREATED --> FUNDS_DEBITED : DEBIT_SUCCESS
    CREATED --> CANCELLED : DEBIT_FAILED

    FUNDS_DEBITED --> FRAUD_CHECK_IN_PROGRESS : FRAUD_CHECK_STARTED

    FRAUD_CHECK_IN_PROGRESS --> APPROVED : FRAUD_CHECK_APPROVED
    FRAUD_CHECK_IN_PROGRESS --> REJECTED : FRAUD_CHECK_REJECTED
    FRAUD_CHECK_IN_PROGRESS --> MANUAL_REVIEW_PENDING : MANUAL_REVIEW_REQUIRED

    MANUAL_REVIEW_PENDING --> APPROVED : MANUAL_REVIEW_APPROVED
    MANUAL_REVIEW_PENDING --> REJECTED : MANUAL_REVIEW_REJECTED
    MANUAL_REVIEW_PENDING --> APPROVED : CUT_OFF_TIME_EXPIRED

    APPROVED --> FUNDS_TRANSFERRED : TRANSFER_SUCCESS

    FUNDS_TRANSFERRED --> SUCCESS : CLIENT_NOTIFIED

    REJECTED --> REFUNDING : REFUND_INITIATED

    REFUNDING --> CANCELLED : REFUND_SUCCESS

    SUCCESS --> [*]
    CANCELLED --> [*]
```

## Покрытие сценариев

### 1. Успешный платёж

```
CREATED → FUNDS_DEBITED → FRAUD_CHECK_IN_PROGRESS → APPROVED → FUNDS_TRANSFERRED → SUCCESS
```

### 2. Антифрод вернул отказ

```
CREATED → FUNDS_DEBITED → FRAUD_CHECK_IN_PROGRESS → REJECTED → REFUNDING → CANCELLED
```

Компенсации: `REFUND_FUNDS` (возврат средств) → `CANCEL_PAYMENT` (отмена платежа). Уведомления: клиенту об отказе, в службу безопасности о подозрительной операции.

### 3. Ручная проверка - оператор одобрил

```
CREATED → FUNDS_DEBITED → FRAUD_CHECK_IN_PROGRESS → MANUAL_REVIEW_PENDING → APPROVED → FUNDS_TRANSFERRED → SUCCESS
```

### 4. Ручная проверка - оператор отклонил

```
CREATED → FUNDS_DEBITED → FRAUD_CHECK_IN_PROGRESS → MANUAL_REVIEW_PENDING → REJECTED → REFUNDING → CANCELLED
```

### 5. Сработал таймер cut-off-time

```
CREATED → FUNDS_DEBITED → FRAUD_CHECK_IN_PROGRESS → MANUAL_REVIEW_PENDING → APPROVED → FUNDS_TRANSFERRED → SUCCESS
```

По истечении cut-off-time транзакция считается разрешённой по умолчанию и проводится далее по успешному сценарию.

### 6. Ошибка при списании средств

```
CREATED → CANCELLED
```

Компенсация: `CANCEL_PAYMENT` (отмена созданной записи о платеже).
