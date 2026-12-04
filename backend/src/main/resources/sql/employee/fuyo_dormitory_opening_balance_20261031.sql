-- ProjectAdmin / Fuyo
-- 2026-10-31時点の寮費金額残を、既存の適用日数ベース残高へ一度だけ合わせる。
--
-- 元資料では「寮費金額残 = 寮費日額 × 寮費日数残」であり、
-- 2026-11-01から運用を開始するため、適用開始日を残日数分だけ遡らせる。
-- 既存の日報・控除明細・従業員情報は更新または削除しない。
-- 既に利用者が適用開始日を変更した設定も上書きしない。

SET NAMES utf8mb4;

UPDATE employee_payroll_item_enrollment enrollment
JOIN payroll_item_balance_policy policy
  ON policy.id = enrollment.balance_policy_id
 AND policy.tenant_id = enrollment.tenant_id
 AND policy.target_type = 'DEDUCTION'
 AND policy.target_code = 'DORMITORY_FEE'
 AND policy.deleted_at IS NULL
JOIN employee employee_item
  ON employee_item.id = enrollment.employee_id
 AND employee_item.tenant_id = enrollment.tenant_id
 AND employee_item.deleted_at IS NULL
LEFT JOIN employee_payroll_item_enrollment conflict
  ON conflict.employee_id = enrollment.employee_id
 AND conflict.balance_policy_id = enrollment.balance_policy_id
 AND conflict.tenant_id = enrollment.tenant_id
 AND conflict.deleted_at IS NULL
 AND conflict.id <> enrollment.id
 AND conflict.effective_from = CASE employee_item.employee_code
     WHEN 'FUYO-22' THEN DATE('2026-10-24')
     ELSE DATE('2026-11-01')
 END
SET enrollment.effective_from = CASE employee_item.employee_code
    -- 10/31時点の残日数が8日のため、10/24から8日分を発生させる。
    WHEN 'FUYO-22' THEN DATE('2026-10-24')
    -- 10/31時点の残額が0円の従業員は、11/1から発生させる。
    WHEN 'FUYO-1' THEN DATE('2026-11-01')
    WHEN 'FUYO-2' THEN DATE('2026-11-01')
    WHEN 'FUYO-3' THEN DATE('2026-11-01')
    WHEN 'FUYO-4' THEN DATE('2026-11-01')
    WHEN 'FUYO-9' THEN DATE('2026-11-01')
    WHEN 'FUYO-10' THEN DATE('2026-11-01')
    WHEN 'FUYO-11' THEN DATE('2026-11-01')
    WHEN 'FUYO-15' THEN DATE('2026-11-01')
    WHEN 'FUYO-16' THEN DATE('2026-11-01')
    WHEN 'FUYO-18' THEN DATE('2026-11-01')
    WHEN 'FUYO-20' THEN DATE('2026-11-01')
    ELSE enrollment.effective_from
END,
    enrollment.updated_at = CURRENT_TIMESTAMP(6)
WHERE enrollment.tenant_id = 'default'
  AND enrollment.deleted_at IS NULL
  AND enrollment.effective_to IS NULL
  AND enrollment.effective_from = DATE('2026-10-31')
  AND employee_item.employee_code IN (
      'FUYO-1', 'FUYO-2', 'FUYO-3', 'FUYO-4', 'FUYO-9',
      'FUYO-10', 'FUYO-11', 'FUYO-15', 'FUYO-16', 'FUYO-18',
      'FUYO-20', 'FUYO-22'
  )
  -- 元資料と従業員別日額が一致する設定だけを補正する。
  AND CAST(JSON_UNQUOTE(JSON_EXTRACT(
      enrollment.settings_json, '$.dormitoryDailyAmount'
  )) AS DECIMAL(12, 2)) = CASE employee_item.employee_code
      WHEN 'FUYO-3' THEN 2900
      WHEN 'FUYO-10' THEN 1500
      WHEN 'FUYO-22' THEN 1500
      ELSE 1700
  END
  AND conflict.id IS NULL;
