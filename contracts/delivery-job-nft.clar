;; ===== DELIVERY JOB NFT CONTRACT =====
;; Title: Delivery Job NFT
;; Description: Implements SIP-009 NFT standard for tokenizing delivery jobs
;; Version: 1.0.0
;; License: MIT
;;
;; This contract represents delivery jobs as Non-Fungible Tokens (NFTs) following
;; the SIP-009 standard. Each NFT represents a unique delivery job and tracks its
;; metadata, status, and ownership transfer from Shipper to Courier.

;; ===== CONSTANTS =====

;; Error codes
(define-constant err-unauthorized (err u100))
(define-constant err-not-found (err u101))
(define-constant err-already-completed (err u102))
(define-constant err-invalid-status (err u103))
(define-constant err-invalid-input (err u104))
(define-constant err-not-owner (err u105))
(define-constant err-transfer-failed (err u106))

;; Job status constants
(define-constant status-pending 0x00)
(define-constant status-in-transit 0x01)
(define-constant status-delivered 0x02)
(define-constant status-cancelled 0x03)

;; Contract owner (deployer)
(define-constant contract-owner tx-sender)

;; ===== TOKEN DEFINITIONS =====

;; Define the NFT for delivery jobs
;; Each token ID represents a unique delivery job
(define-non-fungible-token delivery-job-id uint)

;; ===== DATA STRUCTURES =====

;; Job metadata map: stores details about each delivery job
(define-map job-metadata uint {
  origin: (string-ascii 128),
  destination: (string-ascii 128),
  payment-amount: uint,
  metadata-uri: (string-ascii 256),
  shipper: principal,
  current-status: (buff 1),
  created-at: uint,
  completed-at: uint,
  proof-of-delivery-uri: (string-ascii 256)
})

;; Track the next job ID to mint
(define-data-var next-job-id uint u1)

;; Track total jobs created
(define-data-var total-jobs-created uint u0)

;; ===== PRIVATE FUNCTIONS =====

;; Validates that a job exists
;; @param job-id: ID of the job to validate
;; @returns: Boolean indicating if job exists
(define-private (job-exists (job-id uint))
  (is-some (map-get? job-metadata job-id))
)

;; Validates that a principal owns a job NFT
;; @param job-id: ID of the job
;; @param owner: Principal to check ownership
;; @returns: Boolean indicating ownership
(define-private (is-job-owner (job-id uint) (owner principal))
  (is-eq (nft-get-owner? delivery-job-id job-id) (some owner))
)

;; ===== READ-ONLY FUNCTIONS =====

;; Gets the metadata for a specific job
;; @param job-id: ID of the job
;; @returns: Optional tuple containing job metadata
(define-read-only (get-job-metadata (job-id uint))
  (map-get? job-metadata job-id)
)

;; Gets the current owner of a job NFT
;; @param job-id: ID of the job
;; @returns: Optional principal representing the owner
(define-read-only (get-job-owner (job-id uint))
  (nft-get-owner? delivery-job-id job-id)
)

;; Gets the current status of a job
;; @param job-id: ID of the job
;; @returns: Optional buff representing the job status
(define-read-only (get-job-status (job-id uint))
  (get current-status (map-get? job-metadata job-id))
)

;; Gets the payment amount for a job
;; @param job-id: ID of the job
;; @returns: Optional uint representing the payment amount
(define-read-only (get-job-payment (job-id uint))
  (get payment-amount (map-get? job-metadata job-id))
)

;; Gets the metadata URI for a job
;; @param job-id: ID of the job
;; @returns: Optional string representing the Gaia metadata URI
(define-read-only (get-job-metadata-uri (job-id uint))
  (get metadata-uri (map-get? job-metadata job-id))
)

;; Gets the proof of delivery URI for a job
;; @param job-id: ID of the job
;; @returns: Optional string representing the PoD URI
(define-read-only (get-job-proof-of-delivery (job-id uint))
  (get proof-of-delivery-uri (map-get? job-metadata job-id))
)

;; Gets the total number of jobs created
;; @returns: uint representing total jobs
(define-read-only (get-total-jobs)
  (var-get total-jobs-created)
)

;; Gets the next job ID that will be minted
;; @returns: uint representing the next job ID
(define-read-only (get-next-job-id)
  (var-get next-job-id)
)

;; ===== PUBLIC FUNCTIONS =====

;; Mints a new delivery job NFT
;; @param origin: Origin location of the delivery
;; @param destination: Destination location of the delivery
;; @param payment-amount: Payment amount in microSTX
;; @param metadata-uri: URI pointing to Gaia storage with job details
;; @returns: Response with the new job ID or error
(define-public (mint-job (origin (string-ascii 128)) (destination (string-ascii 128)) (payment-amount uint) (metadata-uri (string-ascii 256)))
  (let ((job-id (var-get next-job-id)))
    ;; Validate inputs
    (asserts! (> (len origin) u0) err-invalid-input)
    (asserts! (> (len destination) u0) err-invalid-input)
    (asserts! (> payment-amount u0) err-invalid-input)
    (asserts! (> (len metadata-uri) u0) err-invalid-input)

    ;; Mint the NFT
    (try! (nft-mint? delivery-job-id job-id tx-sender))

    ;; Store job metadata
    (map-set job-metadata job-id {
      origin: origin,
      destination: destination,
      payment-amount: payment-amount,
      metadata-uri: metadata-uri,
      shipper: tx-sender,
      current-status: status-pending,
      created-at: burn-block-height,
      completed-at: u0,
      proof-of-delivery-uri: ""
    })

    ;; Update counters
    (var-set next-job-id (+ job-id u1))
    (var-set total-jobs-created (+ (var-get total-jobs-created) u1))

    ;; Emit event
    (print {
      event: "job-minted",
      job-id: job-id,
      shipper: tx-sender,
      origin: origin,
      destination: destination,
      payment: payment-amount
    })

    (ok job-id)
  )
)

;; Transfers a job NFT from shipper to courier (job acceptance)
;; @param job-id: ID of the job to transfer
;; @param recipient: Principal address of the courier accepting the job
;; @returns: Response indicating success or error
(define-public (transfer-job (job-id uint) (recipient principal))
  (begin
    ;; Validate job exists
    (asserts! (job-exists job-id) err-not-found)

    ;; Validate caller is the current owner
    (asserts! (is-job-owner job-id tx-sender) err-not-owner)

    ;; Validate job is still pending
    (asserts! (is-eq (get-job-status job-id) (some status-pending)) err-invalid-status)

    ;; Transfer the NFT
    (try! (nft-transfer? delivery-job-id job-id tx-sender recipient))

    ;; Emit event
    (print {
      event: "job-transferred",
      job-id: job-id,
      from: tx-sender,
      to: recipient
    })

    (ok true)
  )
)

;; Updates the status of a job
;; @param job-id: ID of the job
;; @param new-status: New status code (0x00=pending, 0x01=in-transit, 0x02=delivered, 0x03=cancelled)
;; @returns: Response indicating success or error
(define-public (update-job-status (job-id uint) (new-status (buff 1)))
  (let ((job-info (map-get? job-metadata job-id)))
    ;; Validate job exists
    (asserts! (is-some job-info) err-not-found)

    ;; Validate caller is the current owner (courier)
    (asserts! (is-job-owner job-id tx-sender) err-not-owner)

    ;; Validate new status is valid
    (asserts! (or
      (is-eq new-status status-pending)
      (is-eq new-status status-in-transit)
      (is-eq new-status status-delivered)
      (is-eq new-status status-cancelled)
    ) err-invalid-status)

    ;; Update the status
    (map-set job-metadata job-id (merge
      (unwrap-panic job-info)
      { current-status: new-status }
    ))

    ;; Emit event
    (print {
      event: "job-status-updated",
      job-id: job-id,
      new-status: new-status
    })

    (ok true)
  )
)

;; Marks a job as completed and records the proof of delivery URI
;; @param job-id: ID of the job
;; @param proof-uri: URI pointing to the proof of delivery in Gaia
;; @returns: Response indicating success or error
(define-public (complete-job (job-id uint) (proof-uri (string-ascii 256)))
  (let ((job-info (map-get? job-metadata job-id)))
    ;; Validate job exists
    (asserts! (is-some job-info) err-not-found)

    ;; Validate caller is the current owner (courier)
    (asserts! (is-job-owner job-id tx-sender) err-not-owner)

    ;; Validate job is in transit
    (asserts! (is-eq (get-job-status job-id) (some status-in-transit)) err-invalid-status)

    ;; Validate proof URI is provided
    (asserts! (> (len proof-uri) u0) err-invalid-input)

    ;; Update job status to delivered and record proof
    (map-set job-metadata job-id (merge
      (unwrap-panic job-info)
      {
        current-status: status-delivered,
        completed-at: burn-block-height,
        proof-of-delivery-uri: proof-uri
      }
    ))

    ;; Emit event
    (print {
      event: "job-completed",
      job-id: job-id,
      courier: tx-sender,
      proof-uri: proof-uri,
      completed-at: burn-block-height
    })

    (ok true)
  )
)

;; Cancels a job (only shipper can cancel pending jobs)
;; @param job-id: ID of the job to cancel
;; @returns: Response indicating success or error
(define-public (cancel-job (job-id uint))
  (let ((job-info (map-get? job-metadata job-id)))
    ;; Validate job exists
    (asserts! (is-some job-info) err-not-found)

    ;; Validate caller is the shipper
    (asserts! (is-eq (get shipper (unwrap-panic job-info)) tx-sender) err-unauthorized)

    ;; Validate job is still pending
    (asserts! (is-eq (get-job-status job-id) (some status-pending)) err-invalid-status)

    ;; Update job status to cancelled
    (map-set job-metadata job-id (merge
      (unwrap-panic job-info)
      { current-status: status-cancelled }
    ))

    ;; Emit event
    (print {
      event: "job-cancelled",
      job-id: job-id,
      shipper: tx-sender
    })

    (ok true)
  )
)
