class WidenWeightOnSaudaGrades < ActiveRecord::Migration[7.1]
  def change
    # 8 digits before the point, not the 7 the old precision allowed.
    change_column :sauda_grades, :weight, :decimal, precision: 11, scale: 3, null: false
  end
end
