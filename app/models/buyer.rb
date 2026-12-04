class Buyer < Party
  has_many :sauda_bills, dependent: :restrict_with_error
end
