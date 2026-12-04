-- ProjectAdminSystem V1 / Fuyo
-- 専用基盤で算出する前払い・貯金・借入返済を重複登録せず、
-- 控除マスターから直接利用する会社固有控除だけを保証する。

SET NAMES utf8mb4;

INSERT INTO deduction_masters (
    deduction_code,
    deduction_name,
    deduction_type,
    calculation_type,
    rule_name,
    default_amount,
    allow_manual_input,
    min_amount,
    max_amount,
    deduction_unit,
    detail_view_type,
    show_on_daily_statement,
    show_on_monthly_statement,
    carry_to_monthly_settlement,
    display_order,
    enabled,
    note,
    tenant_id,
    created_at,
    updated_at,
    deleted_at
)
SELECT
    seed.deduction_code,
    seed.deduction_name,
    'LEGAL',
    'MANUAL',
    NULL,
    0,
    TRUE,
    0,
    10000000,
    'DAILY',
    'NONE',
    TRUE,
    FALSE,
    TRUE,
    160,
    TRUE,
    '日次の概算初期値を提示し、必要に応じて手動変更する。月次締めで未返金残高を精算する',
    'default',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6),
    NULL
FROM (
    SELECT 'LEGAL_DEPOSIT' AS deduction_code,
           '法定準備金' AS deduction_name
) seed
WHERE NOT EXISTS (
    SELECT 1
    FROM deduction_masters existing
    WHERE existing.tenant_id = 'default'
      AND existing.deduction_code = seed.deduction_code
      AND existing.deleted_at IS NULL
);

-- 長期の従業員貸付とは区別する、短期の前借り。
-- 残高の発生は従業員画面の共通取引（BALANCE_ACCRUAL）で登録し、
-- 日報で実際に控除した金額だけ残高から消化する。
INSERT INTO deduction_masters (
    deduction_code,
    deduction_name,
    deduction_type,
    calculation_type,
    rule_name,
    default_amount,
    allow_manual_input,
    min_amount,
    max_amount,
    deduction_unit,
    detail_view_type,
    show_on_daily_statement,
    show_on_monthly_statement,
    carry_to_monthly_settlement,
    display_order,
    enabled,
    note,
    tenant_id,
    created_at,
    updated_at,
    deleted_at
)
SELECT
    'SHORT_TERM_ADVANCE',
    '前借り',
    'COMPANY',
    'MANUAL',
    NULL,
    0,
    TRUE,
    0,
    10000000,
    'BOTH',
    'NONE',
    TRUE,
    TRUE,
    TRUE,
    155,
    TRUE,
    '短期前借り。残高発生を登録し、日報控除で返済、未返済額は翌月へ繰り越す',
    'default',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6),
    NULL
WHERE NOT EXISTS (
    SELECT 1
    FROM deduction_masters existing
    WHERE existing.tenant_id = 'default'
      AND existing.deduction_code = 'SHORT_TERM_ADVANCE'
      AND existing.deleted_at IS NULL
);

INSERT INTO deduction_masters (
    deduction_code,
    deduction_name,
    deduction_type,
    calculation_type,
    rule_name,
    default_amount,
    allow_manual_input,
    min_amount,
    max_amount,
    deduction_unit,
    detail_view_type,
    show_on_daily_statement,
    show_on_monthly_statement,
    carry_to_monthly_settlement,
    display_order,
    enabled,
    note,
    tenant_id,
    created_at,
    updated_at,
    deleted_at
)
SELECT
    seed.deduction_code,
    seed.deduction_name,
    'COMPANY',
    'MANUAL',
    NULL,
    0,
    TRUE,
    0,
    10000000,
    'DAILY',
    'NONE',
    TRUE,
    FALSE,
    FALSE,
    130,
    TRUE,
    '毎月1,000円を残額へ発生させ、日報では0円を初期値として実徴収額を入力する',
    'default',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6),
    NULL
FROM (
    SELECT 'WIFI_FEE' AS deduction_code,
           'Wi-Fi使用料' AS deduction_name
) seed
WHERE NOT EXISTS (
    SELECT 1
    FROM deduction_masters existing
    WHERE existing.tenant_id = 'default'
      AND existing.deduction_code = seed.deduction_code
      AND existing.deleted_at IS NULL
);

-- 旧初期データのJava Enum非互換値を、V1の確定仕様へ補正する。
UPDATE deduction_masters
SET deduction_name = '法定準備金',
    deduction_type = 'LEGAL',
    calculation_type = 'AUTO',
    rule_name = 'DAILY_LEGAL_DEPOSIT_ESTIMATE',
    default_amount = 0,
    allow_manual_input = TRUE,
    min_amount = 0,
    max_amount = 10000000,
    deduction_unit = 'DAILY',
    detail_view_type = 'NONE',
    show_on_daily_statement = TRUE,
    show_on_monthly_statement = FALSE,
    carry_to_monthly_settlement = TRUE,
    display_order = 160,
    enabled = TRUE,
    note = '月額予測法定控除合計÷20を初期値とし、必要に応じて日報で手動変更する。月次締めで預り総額を返金する',
    updated_at = CURRENT_TIMESTAMP(6),
    deleted_at = NULL
WHERE tenant_id = 'default'
  AND deduction_code = 'LEGAL_DEPOSIT';

UPDATE deduction_masters
SET deduction_name = '前借り',
    deduction_type = 'COMPANY',
    calculation_type = 'MANUAL',
    rule_name = NULL,
    default_amount = COALESCE(default_amount, 0),
    allow_manual_input = TRUE,
    min_amount = 0,
    max_amount = 10000000,
    deduction_unit = 'BOTH',
    detail_view_type = 'NONE',
    show_on_daily_statement = TRUE,
    show_on_monthly_statement = TRUE,
    carry_to_monthly_settlement = TRUE,
    display_order = 155,
    enabled = TRUE,
    note = '短期前借り。残高発生を登録し、日報控除で返済、未返済額は翌月へ繰り越す',
    updated_at = CURRENT_TIMESTAMP(6),
    deleted_at = NULL
WHERE tenant_id = 'default'
  AND deduction_code = 'SHORT_TERM_ADVANCE';

UPDATE deduction_masters
SET deduction_name = 'Wi-Fi使用料',
    deduction_type = 'COMPANY',
    calculation_type = 'MANUAL',
    rule_name = NULL,
    default_amount = 0,
    allow_manual_input = TRUE,
    min_amount = 0,
    max_amount = 10000000,
    deduction_unit = 'DAILY',
    detail_view_type = 'NONE',
    show_on_daily_statement = TRUE,
    show_on_monthly_statement = FALSE,
    carry_to_monthly_settlement = FALSE,
    display_order = 130,
    enabled = TRUE,
    note = '毎月1,000円を残額へ発生させ、日報では0円を初期値として実徴収額を入力する',
    updated_at = CURRENT_TIMESTAMP(6),
    deleted_at = NULL
WHERE tenant_id = 'default'
  AND deduction_code = 'WIFI_FEE';

-- Wi-Fi使用料は従業員ごとに利用有無を設定し、勤務月ごとに1,000円を発生させる。
-- 日報の入力初期値は0円とし、当月残額の範囲内で実際の徴収額を入力する。
-- 前月未徴収額は翌月へ繰り越さない。
-- 従業員画面はこのポリシーをカタログとして読み込むため、コード固有の画面実装は不要。
INSERT INTO payroll_item_balance_policy (
    target_type, target_master_id, target_code, display_name,
    application_scope, balance_unit, balance_tracking_flag, input_source,
    accrual_frequency, accrual_rule_name,
    carry_forward_flag, advance_consumption_flag, active_flag,
    tenant_id, created_at, updated_at, deleted_at
)
SELECT 'DEDUCTION', deduction.id, deduction.deduction_code, deduction.deduction_name,
       'EMPLOYEE_ENROLLMENT', 'AMOUNT', TRUE, 'DAILY_REPORT',
       'MONTHLY', 'MONTHS_TIMES_PARAMETER:wifiMonthlyAmount',
       FALSE, FALSE, TRUE,
       deduction.tenant_id, CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6), NULL
FROM deduction_masters deduction
WHERE deduction.tenant_id = 'default'
  AND deduction.deduction_code = 'WIFI_FEE'
  AND deduction.deleted_at IS NULL
ON DUPLICATE KEY UPDATE
    target_master_id = VALUES(target_master_id),
    display_name = VALUES(display_name),
    application_scope = VALUES(application_scope),
    balance_unit = VALUES(balance_unit),
    balance_tracking_flag = VALUES(balance_tracking_flag),
    input_source = VALUES(input_source),
    accrual_frequency = VALUES(accrual_frequency),
    accrual_rule_name = VALUES(accrual_rule_name),
    carry_forward_flag = VALUES(carry_forward_flag),
    advance_consumption_flag = VALUES(advance_consumption_flag),
    active_flag = TRUE,
    updated_at = CURRENT_TIMESTAMP(6),
    deleted_at = NULL;

-- 月額は定義マスターの初期値として管理し、必要になれば従業員別設定で上書きできる。
INSERT INTO payroll_item_parameter_definition (
    balance_policy_id, parameter_key, display_name, input_type,
    required_flag, default_value, options_json,
    rule_parameter_flag, daily_display_flag, input_source_override_flag,
    display_order, active_flag, tenant_id,
    created_at, updated_at, deleted_at
)
SELECT policy.id, 'wifiMonthlyAmount', 'Wi-Fi月額', 'NUMBER',
       TRUE, '1000', NULL,
       TRUE, FALSE, FALSE,
       10, TRUE, policy.tenant_id,
       CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6), NULL
FROM payroll_item_balance_policy policy
WHERE policy.target_type = 'DEDUCTION'
  AND policy.target_code = 'WIFI_FEE'
  AND policy.deleted_at IS NULL
ON DUPLICATE KEY UPDATE
    display_name = VALUES(display_name),
    input_type = VALUES(input_type),
    required_flag = VALUES(required_flag),
    default_value = VALUES(default_value),
    rule_parameter_flag = VALUES(rule_parameter_flag),
    display_order = VALUES(display_order),
    active_flag = TRUE,
    updated_at = CURRENT_TIMESTAMP(6),
    deleted_at = NULL;

INSERT INTO payroll_item_balance_policy (
    target_type, target_master_id, target_code, display_name,
    application_scope, balance_unit, balance_tracking_flag, input_source,
    accrual_frequency, accrual_rule_name,
    carry_forward_flag, advance_consumption_flag, active_flag,
    tenant_id, created_at, updated_at, deleted_at
)
SELECT 'DEDUCTION', deduction.id, deduction.deduction_code, deduction.deduction_name,
       'EMPLOYEE_ENROLLMENT', 'AMOUNT', TRUE, 'DAILY_REPORT_AND_TRANSACTION',
       'MANUAL', 'MANUAL_TRANSACTION',
       TRUE, FALSE, TRUE,
       deduction.tenant_id, CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6), NULL
FROM deduction_masters deduction
WHERE deduction.tenant_id = 'default'
  AND deduction.deduction_code = 'SHORT_TERM_ADVANCE'
  AND deduction.deleted_at IS NULL
ON DUPLICATE KEY UPDATE
    target_master_id = VALUES(target_master_id),
    display_name = VALUES(display_name),
    application_scope = VALUES(application_scope),
    balance_unit = VALUES(balance_unit),
    balance_tracking_flag = VALUES(balance_tracking_flag),
    input_source = VALUES(input_source),
    accrual_frequency = VALUES(accrual_frequency),
    accrual_rule_name = VALUES(accrual_rule_name),
    carry_forward_flag = VALUES(carry_forward_flag),
    advance_consumption_flag = VALUES(advance_consumption_flag),
    active_flag = TRUE,
    updated_at = CURRENT_TIMESTAMP(6),
    deleted_at = NULL;

-- 旧データの法定控除にだけ存在する非互換値をAUTOへ移行する。
UPDATE deduction_masters
SET calculation_type = 'AUTO',
    updated_at = CURRENT_TIMESTAMP(6)
WHERE tenant_id = 'default'
  AND deduction_code IN (
      'INCOME_TAX',
      'RESIDENT_TAX',
      'HEALTH_INSURANCE',
      'CHILD_SUPPORT',
      'WELFARE_PENSION',
      'EMPLOYMENT_INSURANCE'
  )
  AND (calculation_type IS NULL OR calculation_type NOT IN ('MANUAL', 'FIXED', 'AUTO'));

-- 旧初期データに存在する専用基盤由来の表示メタデータは削除しない。
-- 日報の専用入力欄と二重表示しないよう月次専用へ寄せ、Enum非互換値を解消する。
UPDATE deduction_masters
SET calculation_type = 'MANUAL',
    deduction_unit = 'MONTHLY',
    detail_view_type = 'NONE',
    show_on_daily_statement = FALSE,
    show_on_monthly_statement = TRUE,
    updated_at = CURRENT_TIMESTAMP(6)
WHERE tenant_id = 'default'
  AND deduction_code IN ('ADVANCE_PAYMENT', 'SAVINGS', 'LOAN_REPAYMENT')
  AND deleted_at IS NULL;

-- Java Enumへ変換できない旧値を残さない。
UPDATE deduction_masters
SET calculation_type = 'MANUAL',
    updated_at = CURRENT_TIMESTAMP(6)
WHERE tenant_id = 'default'
  AND (calculation_type IS NULL OR calculation_type NOT IN ('MANUAL', 'FIXED', 'AUTO'))
  AND deleted_at IS NULL;
