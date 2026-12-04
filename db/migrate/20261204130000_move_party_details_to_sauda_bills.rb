class MovePartyDetailsToSaudaBills < ActiveRecord::Migration[7.1]
  def up
    add_column :sauda_bills, :destination, :string
    add_column :sauda_bills, :transporter_name, :string
    add_column :sauda_bills, :bilty_no, :string
    add_column :sauda_bills, :bilty_date, :date

    execute <<~SQL
      UPDATE sauda_bills
      SET destination = saudas.destination,
          transporter_name = saudas.transporter_name,
          bilty_no = saudas.bilty_no,
          bilty_date = saudas.bilty_date
      FROM saudas
      WHERE sauda_bills.sauda_id = saudas.id
    SQL

    remove_column :saudas, :destination
    remove_column :saudas, :transporter_name
    remove_column :saudas, :bilty_no
    remove_column :saudas, :bilty_date
  end

  def down
    add_column :saudas, :destination, :string
    add_column :saudas, :transporter_name, :string
    add_column :saudas, :bilty_no, :string
    add_column :saudas, :bilty_date, :date

    # Picks one bill's details per sauda — the reverse of this move can only
    # ever be approximate once different bills have been given different
    # destinations, transporters or biltys.
    execute <<~SQL
      UPDATE saudas
      SET destination = picked.destination,
          transporter_name = picked.transporter_name,
          bilty_no = picked.bilty_no,
          bilty_date = picked.bilty_date
      FROM (
        SELECT DISTINCT ON (sauda_id) sauda_id, destination, transporter_name, bilty_no, bilty_date
        FROM sauda_bills
        ORDER BY sauda_id, id
      ) AS picked
      WHERE saudas.id = picked.sauda_id
    SQL

    remove_column :sauda_bills, :destination
    remove_column :sauda_bills, :transporter_name
    remove_column :sauda_bills, :bilty_no
    remove_column :sauda_bills, :bilty_date
  end
end
