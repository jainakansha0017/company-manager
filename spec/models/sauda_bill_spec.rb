require "rails_helper"

RSpec.describe SaudaBill do
  # Each bill goes to its own buyer, rather than one buyer for the whole
  # sauda, so a split sauda can bill different lots to different buyers.
  it "requires a buyer" do
    bill = build(:sauda_bill, buyer: nil)

    expect(bill).not_to be_valid
    expect(bill.errors[:buyer]).to be_present
  end

  it "rejects a discount of more than the whole amount" do
    bill = build(:sauda_bill, discount_percent: 101)

    expect(bill).not_to be_valid
    expect(bill.errors[:discount_percent]).to be_present
  end
end
