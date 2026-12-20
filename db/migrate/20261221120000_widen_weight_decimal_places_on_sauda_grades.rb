class WidenWeightDecimalPlacesOnSaudaGrades < ActiveRecord::Migration[7.1]
  def change
    # 8 digits before the point, 7 digits after it.
    change_column :sauda_grades, :weight, :decimal, precision: 15, scale: 7, null: false
  end
end
