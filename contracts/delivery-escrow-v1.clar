;; ===== DELIVERY ESCROW CONTRACT =====
;; Title: Delivery Escrow V1
;; Description: Manages locking and conditional release of delivery fees in escrow
;; Version: 1.0.0
;; License: MIT
;;
;; This contract implements a secure escrow mechanism for delivery payments.
;; It locks funds when a job is created and releases them only after the job
;; is marked as completed. It also handles service fees for the platform.

;; ===== CONSTANTS =====

;; Error codes
(define-constant err-unauthorized (err u100))
(define-constant err-not-found (err u101))
(define-constant err-insufficient-balance (err u102))
(define-constant err-invalid-status (err u103))
(define-constant err-invalid-input (err u104))
(define-constant err-transfer-failed (err u105))
(define-constant err-already-released (err u106))

;; Escrow status constants
(define-constant status-pending 0x00)
(define-constant status-released 0x01)
(define-constant status-refunded 0x02)

;; Service fee in basis points (250 = 2.5%)
(define-constant service-fee-bps u250)

;; Contract owner (deployer)
(define-constant contract-owner tx-sender)

;; Platform treasury address (where service fees go)
(define-data-var platform-treasury principal tx-sender)

;; ===== DATA STRUCTURES =====

;; Escrow balance map: tracks locked funds for each job
(define-map job-escrow-balance uint {
  sender: principal,
  recipient: principal,
  amount: uint,
  escrow-status: (buff 1),
  created-at: uint,
  released-at: uint,
  service-fee: uint
})

;; Track total escrow amount locked
(define-data-var total-escrow-locked uint u0)

;; Track total service fees collected
(define-data-var total-service-fees uint u0)

;; ===== PRIVATE FUNCTIONS =====

;; Validates that an escrow entry exists
;; @param job-id: ID of the job
;; @returns: Boolean indicating if escrow exists
(define-private (escrow-exists (job-id uint))
  (is-some (map-get? job-escrow-balance job-id))
)

;; Calculates the service fee for an amount
;; @param amount: Amount to calculate fee on
;; @returns: uint representing the service fee
(define-private (calculate-service-fee (amount uint))
  (/ (* amount service-fee-bps) u10000)
)

;; ===== READ-ONLY FUNCTIONS =====

;; Gets the escrow details for a specific job
;; @param job-id: ID of the job
;; @returns: Optional tuple containing escrow details
(define-read-only (get-escrow-details (job-id uint))
  (map-get? job-escrow-balance job-id)
)

;; Gets the locked amount for a job
;; @param job-id: ID of the job
;; @returns: Optional uint representing the locked amount
(define-read-only (get-escrow-amount (job-id uint))
  (get amount (map-get? job-escrow-balance job-id))
)

;; Gets the status of an escrow
;; @param job-id: ID of the job
;; @returns: Optional buff representing the escrow status
(define-read-only (get-escrow-status (job-id uint))
  (get escrow-status (map-get? job-escrow-balance job-id))
)

;; Gets the service fee for an escrow
;; @param job-id: ID of the job
;; @returns: Optional uint representing the service fee
(define-read-only (get-escrow-service-fee (job-id uint))
  (get service-fee (map-get? job-escrow-balance job-id))
)

;; Gets the total amount locked in escrow
;; @returns: uint representing total locked amount
(define-read-only (get-total-escrow-locked)
  (var-get total-escrow-locked)
)

;; Gets the total service fees collected
;; @returns: uint representing total service fees
(define-read-only (get-total-service-fees)
  (var-get total-service-fees)
)

;; Gets the platform treasury address
;; @returns: principal representing the treasury
(define-read-only (get-platform-treasury)
  (var-get platform-treasury)
)

;; ===== PUBLIC FUNCTIONS =====

;; Deposits funds into escrow for a delivery job
;; @param job-id: ID of the job
;; @param amount: Amount to lock in escrow (in microSTX)
;; @param recipient: Principal address of the courier who will receive funds
;; @returns: Response indicating success or error
(define-public (deposit-escrow (job-id uint) (amount uint) (recipient principal))
  (begin
    ;; Validate inputs
    (asserts! (> amount u0) err-invalid-input)
    (asserts! (not (is-eq tx-sender recipient)) err-invalid-input)

    ;; Validate escrow doesn't already exist for this job
    (asserts! (not (escrow-exists job-id)) err-invalid-input)

    ;; Calculate service fee
    (let ((fee (calculate-service-fee amount)))
      ;; Transfer funds from sender to this contract
      (try! (stx-transfer? amount tx-sender (as-contract tx-sender)))

      ;; Create escrow entry
      (map-set job-escrow-balance job-id {
        sender: tx-sender,
        recipient: recipient,
        amount: amount,
        escrow-status: status-pending,
        created-at: burn-block-height,
        released-at: u0,
        service-fee: fee
      })

      ;; Update total locked amount
      (var-set total-escrow-locked (+ (var-get total-escrow-locked) amount))

      ;; Emit event
      (print {
        event: "escrow-deposited",
        job-id: job-id,
        shipper: tx-sender,
        courier: recipient,
        amount: amount,
        service-fee: fee
      })

      (ok true)
    )
  )
)

;; Releases funds from escrow to the courier after job completion
;; @param job-id: ID of the job
;; @returns: Response indicating success or error
(define-public (release-escrow (job-id uint))
  (let ((escrow-info (map-get? job-escrow-balance job-id)))
    ;; Validate escrow exists
    (asserts! (is-some escrow-info) err-not-found)

    ;; Validate escrow is still pending
    (asserts! (is-eq (get escrow-status (unwrap-panic escrow-info)) status-pending) err-already-released)

    ;; Validate caller is the shipper (who locked the funds)
    (asserts! (is-eq (get sender (unwrap-panic escrow-info)) tx-sender) err-unauthorized)

    ;; Extract escrow details
    (let ((recipient (get recipient (unwrap-panic escrow-info)))
          (amount (get amount (unwrap-panic escrow-info)))
          (fee (get service-fee (unwrap-panic escrow-info)))
          (courier-amount (- amount fee)))

      ;; Transfer courier payment from contract to courier
      (try! (as-contract (stx-transfer? courier-amount (as-contract tx-sender) recipient)))

      ;; Transfer service fee to platform treasury
      (try! (as-contract (stx-transfer? fee (as-contract tx-sender) (var-get platform-treasury))))

      ;; Update escrow status to released
      (map-set job-escrow-balance job-id (merge
        (unwrap-panic escrow-info)
        {
          escrow-status: status-released,
          released-at: burn-block-height
        }
      ))

      ;; Update total locked amount
      (var-set total-escrow-locked (- (var-get total-escrow-locked) amount))

      ;; Update total service fees
      (var-set total-service-fees (+ (var-get total-service-fees) fee))

      ;; Emit event
      (print {
        event: "escrow-released",
        job-id: job-id,
        shipper: tx-sender,
        courier: recipient,
        courier-payment: courier-amount,
        service-fee: fee
      })

      (ok true)
    )
  )
)

;; Refunds escrow funds to the shipper (for cancelled jobs)
;; @param job-id: ID of the job
;; @returns: Response indicating success or error
(define-public (refund-escrow (job-id uint))
  (let ((escrow-info (map-get? job-escrow-balance job-id)))
    ;; Validate escrow exists
    (asserts! (is-some escrow-info) err-not-found)

    ;; Validate escrow is still pending
    (asserts! (is-eq (get escrow-status (unwrap-panic escrow-info)) status-pending) err-already-released)

    ;; Validate caller is the shipper
    (asserts! (is-eq (get sender (unwrap-panic escrow-info)) tx-sender) err-unauthorized)

    ;; Extract escrow details
    (let ((amount (get amount (unwrap-panic escrow-info))))

      ;; Transfer full amount back to shipper
      (try! (as-contract (stx-transfer? amount (as-contract tx-sender) tx-sender)))

      ;; Update escrow status to refunded
      (map-set job-escrow-balance job-id (merge
        (unwrap-panic escrow-info)
        { escrow-status: status-refunded }
      ))

      ;; Update total locked amount
      (var-set total-escrow-locked (- (var-get total-escrow-locked) amount))

      ;; Emit event
      (print {
        event: "escrow-refunded",
        job-id: job-id,
        shipper: tx-sender,
        amount: amount
      })

      (ok true)
    )
  )
)

;; Updates the platform treasury address (admin only)
;; @param new-treasury: New treasury principal address
;; @returns: Response indicating success or error
(define-public (set-platform-treasury (new-treasury principal))
  (begin
    ;; Validate caller is contract owner
    (asserts! (is-eq tx-sender contract-owner) err-unauthorized)

    ;; Update treasury
    (var-set platform-treasury new-treasury)

    ;; Emit event
    (print {
      event: "treasury-updated",
      new-treasury: new-treasury
    })

    (ok true)
  )
)
