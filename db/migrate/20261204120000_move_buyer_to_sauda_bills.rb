class MoveBuyerToSaudaBills < ActiveRecord::Migration[7.1]
  def up
    add_reference :sauda_bills, :buyer, foreign_key: { to_table: :parties }

    execute <<~SQL
      UPDATE sauda_bills
      SET buyer_id = saudas.buyer_id
      FROM saudas
      WHERE sauda_bills.sauda_id = saudas.id
    SQL

    remove_reference :saudas, :buyer, foreign_key: { to_table: :parties }
  end

  def down
    add_reference :saudas, :buyer, foreign_key: { to_table: :parties }

    # Picks one bill's buyer per sauda — the reverse of this move can only ever
    # be approximate once different bills have been given different buyers.
    execute <<~SQL
      UPDATE saudas
      SET buyer_id = picked.buyer_id
      FROM (
        SELECT DISTINCT ON (sauda_id) sauda_id, buyer_id
        FROM sauda_bills
        ORDER BY sauda_id, id
      ) AS picked
      WHERE saudas.id = picked.sauda_id
    SQL

    remove_reference :sauda_bills, :buyer, foreign_key: { to_table: :parties }
  end
end
