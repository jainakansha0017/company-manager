class ChangeCreditDueToIntegerOnSaudas < ActiveRecord::Migration[7.1]
  # Credit due is a count of days, not a sum of money — it never needed the
  # two decimal places a currency column carries.
  def up
    change_column :saudas, :credit_due, :integer
  end

  def down
    change_column :saudas, :credit_due, :decimal, precision: 12, scale: 2
  end
end
