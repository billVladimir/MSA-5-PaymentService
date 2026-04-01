## Запуск

```sh
docker compose up --build
```

## API:

```sh
POST /api/payments - запуск платежа (параметры: amount, clientId, merchantId, fraudScenario, forceDebitFail)
```

```sh
POST /api/payments/:paymentId/review - решение по ручной проверке ({"result": "approved"|"rejected"})
```

Cut-off timer: 2 мин по умолчанию (настраивается через CUT_OFF_DURATION env)
