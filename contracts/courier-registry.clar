;; ===== COURIER REGISTRY CONTRACT =====
;; Title: Courier Registry
;; Description: Manages user roles, authorization, and reputation tracking for couriers and shippers
;; Version: 1.0.0
;; License: MIT
;;
;; This contract serves as the primary access control layer for the delivery network.
;; It maintains registries of couriers and shippers, tracks reputation scores, and
;; provides authorization checks for other contracts in the system.

;; ===== CONSTANTS =====

;; Error codes
(define-constant err-unauthorized (err u100))
(define-constant err-already-registered (err u101))
(define-constant err-not-registered (err u102))
(define-constant err-invalid-reputation (err u103))
(define-constant err-invalid-input (err u104))

;; Contract owner (deployer)
(define-constant contract-owner tx-sender)

;; Minimum reputation score for new couriers
(define-constant min-initial-reputation u50)

;; Maximum reputation score
(define-constant max-reputation u1000)

;; ===== DATA STRUCTURES =====

;; Courier details map: tracks registration status, reputation, and job completion count
(define-map courier-details principal {
  is-registered: bool,
  reputation-score: uint,
  jobs-completed: uint,
  registration-block: uint
})

;; Shipper details map: tracks job posting count
(define-map shipper-details principal {
  jobs-posted: uint,
  registration-block: uint
})

;; Track total couriers and shippers for analytics
(define-data-var total-couriers uint u0)
(define-data-var total-shippers uint u0)

;; ===== PRIVATE FUNCTIONS =====

;; Validates that a principal is a valid courier
;; @param courier: Principal address to validate
;; @returns: Boolean indicating if courier is registered
(define-private (is-valid-courier (courier principal))
  (default-to false (get is-registered (map-get? courier-details courier)))
)

;; Validates that a principal is a valid shipper
;; @param shipper: Principal address to validate
;; @returns: Boolean indicating if shipper is registered
(define-private (is-valid-shipper (shipper principal))
  (is-some (map-get? shipper-details shipper))
)

;; ===== READ-ONLY FUNCTIONS =====

;; Retrieves courier details
;; @param courier: Principal address of the courier
;; @returns: Optional tuple containing courier details or none if not registered
(define-read-only (get-courier-details (courier principal))
  (map-get? courier-details courier)
)

;; Retrieves shipper details
;; @param shipper: Principal address of the shipper
;; @returns: Optional tuple containing shipper details or none if not registered
(define-read-only (get-shipper-details (shipper principal))
  (map-get? shipper-details shipper)
)

;; Checks if a principal is a registered courier
;; @param courier: Principal address to check
;; @returns: Boolean indicating registration status
(define-read-only (is-courier-registered (courier principal))
  (is-valid-courier courier)
)

;; Checks if a principal is a registered shipper
;; @param shipper: Principal address to check
;; @returns: Boolean indicating registration status
(define-read-only (is-shipper-registered (shipper principal))
  (is-valid-shipper shipper)
)

;; Gets the reputation score of a courier
;; @param courier: Principal address of the courier
;; @returns: Optional uint representing reputation score
(define-read-only (get-courier-reputation (courier principal))
  (get reputation-score (map-get? courier-details courier))
)

;; Gets the number of jobs completed by a courier
;; @param courier: Principal address of the courier
;; @returns: Optional uint representing jobs completed
(define-read-only (get-courier-jobs-completed (courier principal))
  (get jobs-completed (map-get? courier-details courier))
)

;; Gets the number of jobs posted by a shipper
;; @param shipper: Principal address of the shipper
;; @returns: Optional uint representing jobs posted
(define-read-only (get-shipper-jobs-posted (shipper principal))
  (get jobs-posted (map-get? shipper-details shipper))
)

;; Gets total number of registered couriers
;; @returns: uint representing total couriers
(define-read-only (get-total-couriers)
  (var-get total-couriers)
)

;; Gets total number of registered shippers
;; @returns: uint representing total shippers
(define-read-only (get-total-shippers)
  (var-get total-shippers)
)

;; ===== PUBLIC FUNCTIONS =====

;; Registers a new courier in the system
;; @param courier: Principal address of the courier to register
;; @returns: Response indicating success or error
(define-public (register-courier (courier principal))
  (begin
    ;; Validate that courier is not already registered
    (asserts! (not (is-valid-courier courier)) err-already-registered)

    ;; Register the courier with initial reputation
    (map-set courier-details courier {
      is-registered: true,
      reputation-score: min-initial-reputation,
      jobs-completed: u0,
      registration-block: burn-block-height
    })

    ;; Increment total couriers counter
    (var-set total-couriers (+ (var-get total-couriers) u1))

    ;; Emit registration event
    (print {
      event: "courier-registered",
      courier: courier,
      reputation: min-initial-reputation,
      block: burn-block-height
    })

    (ok true)
  )
)

;; Registers a new shipper in the system
;; @param shipper: Principal address of the shipper to register
;; @returns: Response indicating success or error
(define-public (register-shipper (shipper principal))
  (begin
    ;; Validate that shipper is not already registered
    (asserts! (not (is-valid-shipper shipper)) err-already-registered)

    ;; Register the shipper
    (map-set shipper-details shipper {
      jobs-posted: u0,
      registration-block: burn-block-height
    })

    ;; Increment total shippers counter
    (var-set total-shippers (+ (var-get total-shippers) u1))

    ;; Emit registration event
    (print {
      event: "shipper-registered",
      shipper: shipper,
      block: burn-block-height
    })

    (ok true)
  )
)

;; Increments the job completion count for a courier
;; @param courier: Principal address of the courier
;; @returns: Response indicating success or error
(define-public (increment-courier-jobs (courier principal))
  (let ((courier-info (map-get? courier-details courier)))
    ;; Validate courier is registered
    (asserts! (is-some courier-info) err-not-registered)

    ;; Update jobs completed count
    (map-set courier-details courier (merge
      (unwrap-panic courier-info)
      { jobs-completed: (+ (get jobs-completed (unwrap-panic courier-info)) u1) }
    ))

    ;; Emit event
    (print {
      event: "courier-jobs-incremented",
      courier: courier,
      new-count: (+ (get jobs-completed (unwrap-panic courier-info)) u1)
    })

    (ok true)
  )
)

;; Increments the job posting count for a shipper
;; @param shipper: Principal address of the shipper
;; @returns: Response indicating success or error
(define-public (increment-shipper-jobs (shipper principal))
  (let ((shipper-info (map-get? shipper-details shipper)))
    ;; Validate shipper is registered
    (asserts! (is-some shipper-info) err-not-registered)

    ;; Update jobs posted count
    (map-set shipper-details shipper (merge
      (unwrap-panic shipper-info)
      { jobs-posted: (+ (get jobs-posted (unwrap-panic shipper-info)) u1) }
    ))

    ;; Emit event
    (print {
      event: "shipper-jobs-incremented",
      shipper: shipper,
      new-count: (+ (get jobs-posted (unwrap-panic shipper-info)) u1)
    })

    (ok true)
  )
)

;; Updates the reputation score of a courier
;; @param courier: Principal address of the courier
;; @param new-reputation: New reputation score (must be between 0 and max-reputation)
;; @returns: Response indicating success or error
(define-public (update-courier-reputation (courier principal) (new-reputation uint))
  (let ((courier-info (map-get? courier-details courier)))
    ;; Validate courier is registered
    (asserts! (is-some courier-info) err-not-registered)

    ;; Validate reputation is within bounds
    (asserts! (<= new-reputation max-reputation) err-invalid-reputation)

    ;; Update reputation score
    (map-set courier-details courier (merge
      (unwrap-panic courier-info)
      { reputation-score: new-reputation }
    ))

    ;; Emit event
    (print {
      event: "courier-reputation-updated",
      courier: courier,
      new-reputation: new-reputation
    })

    (ok true)
  )
)
