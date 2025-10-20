

# **DECENTRALIZED LAST MILE DELIVERY AND COURIER SERVICE NETWORK**

This Product Requirement Document outlines the specification for a decentralized, peer-to-peer last-mile delivery and courier service network built on the Stacks blockchain. The project aims to eliminate reliance on centralized logistics intermediaries by leveraging blockchain's transparency, immutability, and smart contract automation (Source 1.2, 1.3). The core mechanism involves tokenizing delivery jobs as Non-Fungible Tokens (NFTs), securing payments in a transparent escrow, and utilizing Gaia for tamper-proof storage of critical delivery metadata, such as Proof-of-Delivery (PoD) images and GPS logs (Source 1.1, 1.4). This system ensures fair, automated compensation for couriers and provides real-time, auditable tracking for users.

##  **Objectives and Goals**

* **Transparency:** Create an immutable, public record of the entire delivery lifecycle, from job creation to final completion, minimizing disputes (Source 1.1).  
* **Automation:** Utilize Clarity smart contracts to automate escrow management and payment release upon verified Proof-of-Delivery, reducing administrative overhead (Source 1.2).  
* **Security:** Ensure the integrity of all delivery-related data, including GPS coordinates and status updates, via cryptographic anchoring to the Bitcoin layer through Stacks' Proof-of-Transfer (PoX).  
* **Decentralization:** Establish a peer-to-peer marketplace connecting Shippers (users sending packages) and Couriers (delivery personnel) without a central operator.  
* **Scalability:** Design contracts with modularity to handle high volumes of last-mile logistics data, leveraging off-chain Gaia storage for large files (Source 4.1).

## **System Overview**

The system operates as a decentralized application (dApp) where Shippers create Delivery Jobs on-chain. Each job is represented by a unique SIP-009 Non-Fungible Token (NFT). Couriers browse and accept jobs from a queue. The payment (STX or SIP-010 token) is locked in an on-chain Escrow Contract. Upon physical delivery, the Courier uploads a PoD (e.g., photo and timestamped GPS data) to their personal Gaia storage vault, and the link to this metadata is recorded on the Clarity contract. The contract then automatically releases the payment from escrow to the Courier. The final transaction is settled on the Stacks layer and is ultimately secured by the underlying Bitcoin blockchain.

##  **Core Modules**

* **User/Courier Registration:** On-chain identity and reputation system to manage service quality.  
* **Job Creation & NFT Minting:** Interface for Shippers to define package details, destination, and fee, minting a unique NFT representing the job.  
* **Escrow & Payment Handling:** Smart contract mechanism to lock and release funds based on job status.  
* **Real-Time Tracking (Off-chain/Gaia):** Integration layer to handle live data streams (GPS/IoT) and store delivery evidence securely off-chain.  
* **Dispute Resolution:** A simple on-chain mechanism or an extensible arbitration module for handling discrepancies in job completion.

##  **Smart Contract Design (Modular Architecture)**

Contracts are listed in order of importance and deployment sequence.

### **Contract 1: courier-registry**

* Purpose: Manages user roles and authorization. It serves as the primary access control layer, defining who can perform key actions (e.g., only registered couriers can accept jobs).  
* Data Structure:

Code snippet

(define-map courier-details { courier-id: principal } {  
    is-registered: bool,  
    reputation-score: uint,  
    jobs-completed: uint  
})  
(define-map shipper-details { shipper-id: principal } {  
    jobs-posted: uint  
})

* Justification: By isolating registration and reputation management, the core Delivery and Escrow contracts remain cleaner and focused solely on asset logic. It implements role-based authorization, a key security feature in Clarity (Source 3.4). It uses principal as the key for Stacks identities.

### **Contract 2: delivery-job-nft (SIP-009)**

* Purpose: Represents the unique Delivery Job as a Non-Fungible Token (NFT). The ownership of this NFT signifies who is currently responsible for the package (Shipper \-\> Courier).  
* Data Structure:

Code snippet

(define-non-fungible-token delivery-job-id uint)  
(define-data-map job-metadata uint {  
    origin: (string-ascii 128),  
    destination: (string-ascii 128),  
    payment-amount: uint,  
    metadata-uri: (string-ascii 256\) ; URI pointing to Gaia bucket  
})

* Justification: Using SIP-009 for the job ensures atomic transfer of responsibility. Transferring the NFT from the Shipper to the Courier formalizes the acceptance of the job. The metadata-uri points to the relevant off-chain data in Gaia, minimizing Stacks transaction costs while keeping the crucial link on-chain (Source 1.4).

### **Contract 3: delivery-escrow-v1**

* Purpose: Manages the locking and conditional release of the delivery fee (STX or SIP-010 token) between the Shipper and the Courier.  
* Data Structure:

Code snippet

(define-data-map job-escrow-balance uint {  
    sender: principal,  
    recipient: principal,  
    amount: uint,  
    job-status: (buff 32\) ; e.g., 'pending', 'in-transit', 'delivered'  
})

* Justification: This contract holds the token asset. It utilizes Clarity's built-in asset control to ensure that funds are only released via an atomic transfer function (try-transfer) after the delivery-job-nft contract verifies the job is marked as completed and the Gaia PoD URI is logged. This deterministic execution prevents reentrancy issues and guarantees predictability, aligning with Clarity's design principles (Source 3.3).

##  **Technical Stack**

* **Blockchain Layer:** Stacks 2.5 (secured by Bitcoin)  
* **Smart Contract Language:** Clarity v2.1 (Decidable, Lisp-style language) (Source 3.2, 3.3)  
* **Storage Layer:** Gaia decentralized storage for off-chain metadata (JSON for delivery logs, images for Proof-of-Delivery)  
* **API Integration:** Stacks.js / Hiro API endpoints for user and contract interactions  
* **Standards & SIPs:** SIP-009 (Non-Fungible Tokens for Delivery Jobs), SIP-010 (Fungible Tokens for payment, if used), SIP-018 (Trait Standardization), SIP-019 (Transaction Anchoring)

##  **User Roles & Permissions**

* **Shipper:**  
  * **Permissions:** Create a new Delivery Job (mint NFT), deposit funds into escrow, cancel unaccepted jobs, initiate a dispute.  
  * **Identity:** Stacks Wallet Principal.  
* **Courier:**  
  * **Permissions:** View job queue, accept Delivery Job (receive NFT), upload Proof-of-Delivery (PoD) data to Gaia, trigger payment release.  
  * **Identity:** Stacks Wallet Principal, requiring registration via courier-registry.  
* **Recipient:**  
  * **Permissions:** Access read-only tracking data (via metadata URI), optionally sign for digital proof-of-receipt.  
  * **Identity:** Not required to hold a Stacks Wallet; interacts with the system via a unique link/token tied to the Gaia metadata.

##  **Workflow Summary**

1. **Job Creation:** Shipper calls delivery-job-nft::mint-job, providing details and a unique metadata-uri for the job’s Gaia storage location.  
2. **Payment Lock:** Shipper calls delivery-escrow-v1::deposit-escrow, locking the delivery fee and gas costs.  
3. **Job Acceptance:** Courier calls delivery-job-nft::transfer to claim the NFT. The courier-registry checks Courier eligibility. Funds remain locked.  
4. **In-Transit:** Courier updates off-chain GPS logs in the Gaia bucket. The metadata-uri remains constant.  
5. **Completion & PoD:** Upon successful delivery, the Courier uploads the final PoD image/signature to Gaia and calls delivery-job-nft::complete-job, including the final Gaia hash as an argument.  
6. **Payment Release:** The delivery-job-nft contract calls delivery-escrow-v1::release-escrow. The Escrow contract verifies the job status, releases the locked funds to the Courier, and sends a small service fee to the platform treasury.

## **Security & Compliance Considerations**

* On-chain immutability and auditable trails for all job creation, acceptance, and completion status changes (Source 1.1).  
* Contract-level validation logic using Clarity’s predictable execution model to prevent unexpected state changes or runtime errors (Source 3.3).  
* Transaction verification anchored to Bitcoin via Proof-of-Transfer (PoX), providing the highest level of security for asset control.  
* Role-based authorization for data writes and updates, strictly controlled by the courier-registry contract to ensure only authorized principals can manipulate job status.  
* Use of Gaia for off-chain data ensures sensitive, high-volume data (like GPS logs) is not stored directly on Stacks, reducing cost and maximizing privacy, while ensuring data integrity via hash anchoring.

##  **Future Enhancements**

* DAO-based governance upgrade (via SIP-013) to allow Couriers and token holders to vote on fee structures and dispute resolution logic.  
* Cross-chain bridging with Bitcoin L2 protocols to facilitate payments in sBTC.  
* Advanced data indexing via Hiro GraphQL API for building powerful Courier analytics and performance leaderboards.  
* Integration of Oracles for real-time traffic data and dynamic pricing logic within the delivery-escrow-v1 contract.

