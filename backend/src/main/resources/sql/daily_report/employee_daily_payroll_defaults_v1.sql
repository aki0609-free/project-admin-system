-- ProjectAdmin / Fuyo
-- 従業員別の日報初期額（勤務態度手当・管理手当・法定準備金）。
-- Ruleに従業員コードを直書きせず、有効期間付き設定値をRuleパラメータとして渡す。

SET NAMES utf8mb4;

INSERT INTO rule_master (
    rule_name, rule_display_name, rule_type, dsl_type, dsl_text,
    rule_bean_name, result_fact_key, description, priority, active_flag,
    tenant_id, created_at, updated_at, deleted_at
)
VALUES (
    'EMPLOYEE_CONFIGURED_DAILY_AMOUNT',
    '従業員別日報初期額',
    'ALLOWANCE',
    'JEXL',
    'employeeDailyAmount',
    NULL,
    'result',
    '従業員の手当・控除設定に保存した日報初期額を返す。',
    100,
    TRUE,
    'default',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6),
    NULL
)
ON DUPLICATE KEY UPDATE
    rule_display_name = VALUES(rule_display_name),
    rule_type = VALUES(rule_type),
    dsl_type = VALUES(dsl_type),
    dsl_text = VALUES(dsl_text),
    rule_bean_name = NULL,
    result_fact_key = VALUES(result_fact_key),
    description = VALUES(description),
    active_flag = TRUE,
    deleted_at = NULL,
    updated_at = VALUES(updated_at);

INSERT INTO rule_parameter (
    rule_id, param_name, data_type, required_flag, default_value,
    description, order_no, tenant_id, created_at, updated_at, deleted_at
)
SELECT
    rule.id,
    'employeeDailyAmount',
    'DECIMAL',
    TRUE,
    '0',
    '従業員別の日報初期額',
    1,
    rule.tenant_id,
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6),
    NULL
FROM rule_master rule
WHERE rule.tenant_id = 'default'
  AND rule.rule_name = 'EMPLOYEE_CONFIGURED_DAILY_AMOUNT'
  AND rule.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1
      FROM rule_parameter existing
      WHERE existing.rule_id = rule.id
        AND existing.param_name = 'employeeDailyAmount'
        AND existing.deleted_at IS NULL
  );

-- 計算方式を明示し、固定額では0円も有効な設定値として扱う。
UPDATE rule_master
SET dsl_text = 'dailyAmountMode == ''FIXED'' ? employeeDailyAmount : predictedStatutoryDeductionTotal / 20',
    description = '自動計算は月額予測法定控除合計を20日で按分し、固定額は0円を含む従業員別日報初期額を使用する。',
    updated_at = CURRENT_TIMESTAMP(6)
WHERE tenant_id = 'default'
  AND rule_name = 'DAILY_LEGAL_DEPOSIT_ESTIMATE'
  AND deleted_at IS NULL;

INSERT INTO rule_parameter (
    rule_id, param_name, data_type, required_flag, default_value,
    description, order_no, tenant_id, created_at, updated_at, deleted_at
)
SELECT
    rule.id,
    'employeeDailyAmount',
    'DECIMAL',
    TRUE,
    '0',
    '固定額を選択した場合の法定準備金日報初期額（0円を含む）',
    2,
    rule.tenant_id,
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6),
    NULL
FROM rule_master rule
WHERE rule.tenant_id = 'default'
  AND rule.rule_name = 'DAILY_LEGAL_DEPOSIT_ESTIMATE'
  AND rule.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1
      FROM rule_parameter existing
      WHERE existing.rule_id = rule.id
        AND existing.param_name = 'employeeDailyAmount'
        AND existing.deleted_at IS NULL
  );

INSERT INTO rule_parameter (
    rule_id, param_name, data_type, required_flag, default_value,
    description, order_no, tenant_id, created_at, updated_at, deleted_at
)
SELECT
    rule.id,
    'dailyAmountMode',
    'STRING',
    TRUE,
    'AUTO',
    '法定準備金の日報初期額計算方式（AUTOまたはFIXED）',
    1,
    rule.tenant_id,
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6),
    NULL
FROM rule_master rule
WHERE rule.tenant_id = 'default'
  AND rule.rule_name = 'DAILY_LEGAL_DEPOSIT_ESTIMATE'
  AND rule.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1
      FROM rule_parameter existing
      WHERE existing.rule_id = rule.id
        AND existing.param_name = 'dailyAmountMode'
        AND existing.deleted_at IS NULL
  );

UPDATE allowance_masters
SET calculation_type = 'AUTO',
    rule_name = 'EMPLOYEE_CONFIGURED_DAILY_AMOUNT',
    default_amount = 0,
    allow_manual_input = TRUE,
    min_amount = 0,
    note = '従業員別の日報初期額を表示し、日報上で手動変更できる。',
    updated_at = CURRENT_TIMESTAMP(6)
WHERE tenant_id = 'default'
  AND allowance_code = 'ATTENDANCE_ATTITUDE'
  AND deleted_at IS NULL;

INSERT INTO payroll_item_balance_policy (
    target_type, target_master_id, target_code, display_name,
    application_scope, balance_unit, balance_tracking_flag, input_source,
    accrual_frequency, accrual_rule_name,
    carry_forward_flag, advance_consumption_flag, active_flag,
    tenant_id, created_at, updated_at, deleted_at
)
SELECT
    'ALLOWANCE', allowance.id, allowance.allowance_code, allowance.allowance_name,
    'EMPLOYEE_ENROLLMENT', 'AMOUNT', FALSE, 'DAILY_REPORT',
    'MANUAL', 'NONE',
    FALSE, FALSE, TRUE,
    allowance.tenant_id, CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6), NULL
FROM allowance_masters allowance
WHERE allowance.tenant_id = 'default'
  AND allowance.allowance_code = 'ATTENDANCE_ATTITUDE'
  AND allowance.deleted_at IS NULL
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

-- 管理手当は日次固定額ではなく、月初に手当マスターの月額を発生させる。
-- 日報の今回支給額は0円から手入力し、未支給分は翌月へ繰り越さない。
UPDATE allowance_masters
SET calculation_type = 'MANUAL',
    rule_name = NULL,
    default_amount = 0,
    allow_manual_input = TRUE,
    min_amount = 0,
    note = '手当マスターの月額を当月分として発生させ、日報で今回支給額を手入力する。未支給分は翌月へ繰り越さない。',
    updated_at = CURRENT_TIMESTAMP(6)
WHERE tenant_id = 'default'
  AND allowance_code = 'MANAGEMENT_ALLOWANCE'
  AND deleted_at IS NULL;

INSERT INTO payroll_item_balance_policy (
    target_type, target_master_id, target_code, display_name,
    application_scope, balance_unit, balance_tracking_flag, input_source,
    accrual_frequency, accrual_rule_name,
    carry_forward_flag, advance_consumption_flag, active_flag,
    tenant_id, created_at, updated_at, deleted_at
)
SELECT
    'ALLOWANCE', allowance.id, allowance.allowance_code, allowance.allowance_name,
    'EMPLOYEE_ENROLLMENT', 'AMOUNT', TRUE, 'DAILY_REPORT',
    'MONTHLY', 'MONTHS_TIMES_PARAMETER:managementMonthlyAmount',
    FALSE, FALSE, TRUE,
    allowance.tenant_id, CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6), NULL
FROM allowance_masters allowance
WHERE allowance.tenant_id = 'default'
  AND allowance.allowance_code = 'MANAGEMENT_ALLOWANCE'
  AND allowance.deleted_at IS NULL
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

-- 旧設定で従業員別に登録済みの管理手当額を、月額設定へ引き継ぐ。
-- 新しい月額が既に登録済みの場合は上書きしない。
UPDATE employee_payroll_item_enrollment enrollment
JOIN payroll_item_balance_policy policy
  ON policy.id = enrollment.balance_policy_id
 AND policy.tenant_id = enrollment.tenant_id
SET enrollment.settings_json = JSON_SET(
        COALESCE(enrollment.settings_json, JSON_OBJECT()),
        '$.managementMonthlyAmount',
        JSON_UNQUOTE(JSON_EXTRACT(enrollment.settings_json, '$.employeeDailyAmount'))
    ),
    enrollment.updated_at = CURRENT_TIMESTAMP(6)
WHERE policy.tenant_id = 'default'
  AND policy.target_type = 'ALLOWANCE'
  AND policy.target_code = 'MANAGEMENT_ALLOWANCE'
  AND policy.deleted_at IS NULL
  AND enrollment.deleted_at IS NULL
  AND JSON_EXTRACT(enrollment.settings_json, '$.managementMonthlyAmount') IS NULL
  AND JSON_EXTRACT(enrollment.settings_json, '$.employeeDailyAmount') IS NOT NULL;

INSERT INTO payroll_item_balance_policy (
    target_type, target_master_id, target_code, display_name,
    application_scope, balance_unit, balance_tracking_flag, input_source,
    accrual_frequency, accrual_rule_name,
    carry_forward_flag, advance_consumption_flag, active_flag,
    tenant_id, created_at, updated_at, deleted_at
)
SELECT
    'DEDUCTION', deduction.id, deduction.deduction_code, deduction.deduction_name,
    'EMPLOYEE_ENROLLMENT', 'AMOUNT', FALSE, 'DAILY_REPORT',
    'MANUAL', 'NONE',
    FALSE, FALSE, TRUE,
    deduction.tenant_id, CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6), NULL
FROM deduction_masters deduction
WHERE deduction.tenant_id = 'default'
  AND deduction.deduction_code = 'LEGAL_DEPOSIT'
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

INSERT INTO payroll_item_parameter_definition (
    balance_policy_id, parameter_key, display_name, input_type,
    required_flag, default_value, options_json,
    rule_parameter_flag, daily_display_flag, input_source_override_flag,
    rule_value_resolver_key, display_order, active_flag, tenant_id,
    created_at, updated_at, deleted_at
)
SELECT
    policy.id, 'employeeDailyAmount', '日報初期額', 'NUMBER',
    TRUE, '0', NULL,
    TRUE, FALSE, FALSE,
    NULL, 10, TRUE, policy.tenant_id,
    CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6), NULL
FROM payroll_item_balance_policy policy
WHERE policy.tenant_id = 'default'
  AND policy.target_code IN ('ATTENDANCE_ATTITUDE', 'LEGAL_DEPOSIT')
  AND policy.deleted_at IS NULL
ON DUPLICATE KEY UPDATE
    display_name = VALUES(display_name),
    input_type = VALUES(input_type),
    required_flag = VALUES(required_flag),
    default_value = VALUES(default_value),
    rule_parameter_flag = TRUE,
    daily_display_flag = FALSE,
    input_source_override_flag = FALSE,
    rule_value_resolver_key = NULL,
    display_order = VALUES(display_order),
    active_flag = TRUE,
    updated_at = CURRENT_TIMESTAMP(6),
    deleted_at = NULL;

-- 旧「日報初期額」は管理手当の月次残額方式では使用しない。
UPDATE payroll_item_parameter_definition definition_item
JOIN payroll_item_balance_policy policy
  ON policy.id = definition_item.balance_policy_id
 AND policy.tenant_id = definition_item.tenant_id
SET definition_item.active_flag = FALSE,
    definition_item.updated_at = CURRENT_TIMESTAMP(6)
WHERE policy.tenant_id = 'default'
  AND policy.target_type = 'ALLOWANCE'
  AND policy.target_code = 'MANAGEMENT_ALLOWANCE'
  AND definition_item.parameter_key = 'employeeDailyAmount'
  AND definition_item.deleted_at IS NULL;

INSERT INTO payroll_item_parameter_definition (
    balance_policy_id, parameter_key, display_name, input_type,
    required_flag, default_value, options_json,
    rule_parameter_flag, daily_display_flag, input_source_override_flag,
    rule_value_resolver_key, display_order, active_flag, tenant_id,
    created_at, updated_at, deleted_at
)
SELECT
    policy.id, 'managementMonthlyAmount', '当月分（月額）', 'NUMBER',
    TRUE, '0', NULL,
    FALSE, FALSE, FALSE,
    NULL, 10, TRUE, policy.tenant_id,
    CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6), NULL
FROM payroll_item_balance_policy policy
WHERE policy.tenant_id = 'default'
  AND policy.target_type = 'ALLOWANCE'
  AND policy.target_code = 'MANAGEMENT_ALLOWANCE'
  AND policy.deleted_at IS NULL
ON DUPLICATE KEY UPDATE
    display_name = VALUES(display_name),
    input_type = VALUES(input_type),
    required_flag = VALUES(required_flag),
    default_value = COALESCE(
        payroll_item_parameter_definition.default_value,
        VALUES(default_value)
    ),
    rule_parameter_flag = FALSE,
    daily_display_flag = FALSE,
    input_source_override_flag = FALSE,
    rule_value_resolver_key = NULL,
    display_order = VALUES(display_order),
    active_flag = TRUE,
    updated_at = CURRENT_TIMESTAMP(6),
    deleted_at = NULL;

INSERT INTO payroll_item_parameter_definition (
    balance_policy_id, parameter_key, display_name, input_type,
    required_flag, default_value, options_json,
    rule_parameter_flag, daily_display_flag, input_source_override_flag,
    rule_value_resolver_key, display_order, active_flag, tenant_id,
    created_at, updated_at, deleted_at
)
SELECT
    policy.id, 'dailyAmountMode', '計算方式', 'SELECT',
    TRUE, 'AUTO',
    JSON_ARRAY(
        JSON_OBJECT('label', '自動計算', 'value', 'AUTO'),
        JSON_OBJECT('label', '固定額', 'value', 'FIXED')
    ),
    TRUE, FALSE, FALSE,
    NULL, 5, TRUE, policy.tenant_id,
    CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6), NULL
FROM payroll_item_balance_policy policy
WHERE policy.tenant_id = 'default'
  AND policy.target_type = 'DEDUCTION'
  AND policy.target_code = 'LEGAL_DEPOSIT'
  AND policy.deleted_at IS NULL
ON DUPLICATE KEY UPDATE
    display_name = VALUES(display_name),
    input_type = VALUES(input_type),
    required_flag = VALUES(required_flag),
    default_value = VALUES(default_value),
    options_json = VALUES(options_json),
    rule_parameter_flag = TRUE,
    daily_display_flag = FALSE,
    input_source_override_flag = FALSE,
    rule_value_resolver_key = NULL,
    display_order = VALUES(display_order),
    active_flag = TRUE,
    updated_at = CURRENT_TIMESTAMP(6),
    deleted_at = NULL;

-- 移行基準日は従業員固有ではなく、設定履歴の性質で判定する。
-- 1900-01-01 の全員向け基準設定は従来どおり自動計算とし、
-- 実運用日から開始する個別履歴は0円を含めて固定額として扱う。
UPDATE employee_payroll_item_enrollment enrollment
JOIN payroll_item_balance_policy policy
  ON policy.id = enrollment.balance_policy_id
 AND policy.tenant_id = enrollment.tenant_id
SET enrollment.settings_json = JSON_SET(
        COALESCE(enrollment.settings_json, JSON_OBJECT()),
        '$.dailyAmountMode',
        CASE
            WHEN enrollment.effective_from = DATE('1900-01-01') THEN 'AUTO'
            ELSE 'FIXED'
        END
    ),
    enrollment.updated_at = CURRENT_TIMESTAMP(6)
WHERE policy.tenant_id = 'default'
  AND policy.target_type = 'DEDUCTION'
  AND policy.target_code = 'LEGAL_DEPOSIT'
  AND policy.deleted_at IS NULL
  AND enrollment.deleted_at IS NULL
  AND JSON_EXTRACT(enrollment.settings_json, '$.dailyAmountMode') IS NULL;

-- 法定準備金は従来から全従業員に表示されていたため、移行時に表示を落とさない。
-- 自動計算設定により、既存の予測法定控除÷20をそのまま初期値にする。
INSERT INTO employee_payroll_item_enrollment (
    employee_id, balance_policy_id, effective_from, effective_to,
    settings_json, tenant_id, created_at, updated_at, deleted_at
)
SELECT
    employee.id,
    policy.id,
    DATE('1900-01-01'),
    NULL,
    JSON_OBJECT(
        'dailyAmountMode', 'AUTO',
        'employeeDailyAmount', '0'
    ),
    employee.tenant_id,
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6),
    NULL
FROM employee employee
JOIN payroll_item_balance_policy policy
  ON policy.tenant_id = employee.tenant_id
 AND policy.target_type = 'DEDUCTION'
 AND policy.target_code = 'LEGAL_DEPOSIT'
 AND policy.deleted_at IS NULL
WHERE employee.tenant_id = 'default'
  AND employee.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1
      FROM employee_payroll_item_enrollment existing
      WHERE existing.tenant_id = employee.tenant_id
        AND existing.employee_id = employee.id
        AND existing.balance_policy_id = policy.id
  );
