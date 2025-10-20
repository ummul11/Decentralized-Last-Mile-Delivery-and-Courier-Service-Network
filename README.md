# Decentralized Last Mile Delivery and Courier Service Network

This project implements a decentralized, peer-to-peer last-mile delivery and courier service network built on the Stacks blockchain. The system eliminates reliance on centralized logistics intermediaries by leveraging blockchain's transparency, immutability, and smart contract automation.

The core mechanism involves tokenizing delivery jobs as Non-Fungible Tokens (NFTs), securing payments in a transparent escrow, and utilizing Gaia for tamper-proof storage of critical delivery metadata such as Proof-of-Delivery (PoD) images and GPS logs. This system ensures fair, automated compensation for couriers and provides real-time, auditable tracking for users.

## Project Overview

The system operates as a decentralized application (dApp) where Shippers create Delivery Jobs on-chain. Each job is represented by a unique SIP-009 Non-Fungible Token (NFT). Couriers browse and accept jobs from a queue. The payment (STX or SIP-010 token) is locked in an on-chain Escrow Contract. Upon physical delivery, the Courier uploads a PoD (e.g., photo and timestamped GPS data) to their personal Gaia storage vault, and the link to this metadata is recorded on the Clarity contract. The contract then automatically releases the payment from escrow to the Courier.

### Key Objectives

- Transparency: Create an immutable, public record of the entire delivery lifecycle
- Automation: Utilize Clarity smart contracts to automate escrow management and payment release
- Security: Ensure integrity of delivery data through cryptographic anchoring to Bitcoin
- Decentralization: Establish a peer-to-peer marketplace without central operators
- Scalability: Leverage off-chain Gaia storage for handling large volumes of logistics data

## Prerequisites

To work with this project, you need:

- Node.js (version 18 or higher)
- npm or yarn package manager
- Clarinet development tool for Stacks blockchain
- Stacks wallet for testing

## Project Structure

```
.
├── contracts/                 # Clarity smart contracts
├── tests/                     # Unit tests for smart contracts
├── docs/                      # Project documentation
├── rules/                     # Clarity development guidelines
├── settings/                  # Development network configuration
├── Clarinet.toml              # Project manifest
├── package.json               # Node.js dependencies and scripts
└── vitest.config.js           # Testing framework configuration
```

## Smart Contracts

The project consists of three modular smart contracts that work together to implement the delivery service network.

### Courier Registry Contract

The courier-registry contract manages user roles and authorization. It serves as the primary access control layer, defining who can perform key actions (e.g., only registered couriers can accept jobs).

Key features:
- Maintains a registry of couriers and shippers
- Tracks reputation scores for couriers
- Records job completion statistics
- Implements role-based authorization for contract interactions

Data structures:
```
(define-map courier-details { courier-id: principal } {  
    is-registered: bool,  
    reputation-score: uint,  
    jobs-completed: uint  
})

(define-map shipper-details { shipper-id: principal } {  
    jobs-posted: uint  
})
```

Justification: By isolating registration and reputation management, the core Delivery and Escrow contracts remain cleaner and focused solely on asset logic. It implements role-based authorization, a key security feature in Clarity, using principal as the key for Stacks identities.

### Delivery Job NFT Contract

The delivery-job-nft contract represents unique Delivery Jobs as Non-Fungible Tokens (NFTs) following the SIP-009 standard. Ownership of this NFT signifies who is currently responsible for the package (Shipper -> Courier).

Key features:
- Mints NFTs representing delivery jobs
- Manages transfer of job responsibility from Shipper to Courier
- Stores metadata including origin, destination, and payment amount
- Links to off-chain Gaia storage for detailed delivery information

Data structures:
```
(define-non-fungible-token delivery-job-id uint)

(define-data-map job-metadata uint {  
    origin: (string-ascii 128),  
    destination: (string-ascii 128),  
    payment-amount: uint,  
    metadata-uri: (string-ascii 256) ; URI pointing to Gaia bucket  
})
```

Justification: Using SIP-009 for jobs ensures atomic transfer of responsibility. Transferring the NFT from the Shipper to the Courier formalizes the acceptance of the job. The metadata-uri points to relevant off-chain data in Gaia, minimizing Stacks transaction costs while keeping the crucial link on-chain.

### Delivery Escrow Contract

The delivery-escrow-v1 contract manages the locking and conditional release of delivery fees (STX or SIP-010 token) between the Shipper and the Courier.

Key features:
- Locks payment amounts in escrow upon job creation
- Releases funds only after verified job completion
- Tracks job status throughout the delivery process
- Integrates with the NFT contract to verify completion

Data structures:
```
(define-data-map job-escrow-balance uint {  
    sender: principal,  
    recipient: principal,  
    amount: uint,  
    job-status: (buff 32) ; e.g., 'pending', 'in-transit', 'delivered'  
})
```

Justification: This contract holds the token asset. It utilizes Clarity's built-in asset control to ensure that funds are only released via an atomic transfer function after the delivery-job-nft contract verifies the job is marked as completed and the Gaia PoD URI is logged. This deterministic execution prevents reentrancy issues and guarantees predictability.

## Technical Stack

- Blockchain Layer: Stacks 2.5 (secured by Bitcoin)
- Smart Contract Language: Clarity v2.1
- Storage Layer: Gaia decentralized storage for off-chain metadata
- API Integration: Stacks.js / Hiro API endpoints
- Standards: SIP-009 (NFTs), SIP-010 (Fungible Tokens), SIP-018, SIP-019

## User Roles and Permissions

### Shipper

Permissions:
- Create new Delivery Jobs (mint NFTs)
- Deposit funds into escrow
- Cancel unaccepted jobs
- Initiate disputes

Identity: Stacks Wallet Principal

### Courier

Permissions:
- View job queue
- Accept Delivery Jobs (receive NFTs)
- Upload Proof-of-Delivery data to Gaia
- Trigger payment release

Identity: Stacks Wallet Principal, requiring registration via courier-registry

### Recipient

Permissions:
- Access read-only tracking data via metadata URI
- Optionally sign for digital proof-of-receipt

Identity: No Stacks Wallet required; interacts via unique links/tokens tied to Gaia metadata

## Workflow

1. **Job Creation**: Shipper calls delivery-job-nft::mint-job, providing details and a unique metadata-uri for the job's Gaia storage location
2. **Payment Lock**: Shipper calls delivery-escrow-v1::deposit-escrow, locking the delivery fee and gas costs
3. **Job Acceptance**: Courier calls delivery-job-nft::transfer to claim the NFT. The courier-registry checks Courier eligibility. Funds remain locked
4. **In-Transit**: Courier updates off-chain GPS logs in the Gaia bucket. The metadata-uri remains constant
5. **Completion & PoD**: Upon successful delivery, the Courier uploads the final PoD image/signature to Gaia and calls delivery-job-nft::complete-job, including the final Gaia hash as an argument
6. **Payment Release**: The delivery-job-nft contract calls delivery-escrow-v1::release-escrow. The Escrow contract verifies the job status, releases the locked funds to the Courier, and sends a small service fee to the platform treasury

## Setup and Installation

1. Clone the repository:
   ```
   git clone <repository-url>
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. Run tests:
   ```
   npm test
   ```

4. For continuous testing during development:
   ```
   npm run test:watch
   ```

## Development Guidelines

This project follows specific guidelines for Clarity development:

- Architecture patterns are documented in [clarity-architecture-patterns.md](rules/clarity-architecture-patterns.md)
- Best practices are outlined in [clarity-best-practices.md](rules/clarity-best-practices.md)
- Language rules are specified in [clarity-language-rules.md](rules/clarity-language-rules.md)
- Security considerations are detailed in [clarity-security-rules.md](rules/clarity-security-rules.md)
- Testing and deployment procedures are described in [clarity-testing-deployment.md](rules/clarity-testing-deployment.md)

## Security Considerations

- On-chain immutability and auditable trails for all job creation, acceptance, and completion status changes
- Contract-level validation logic using Clarity's predictable execution model to prevent unexpected state changes
- Transaction verification anchored to Bitcoin via Proof-of-Transfer (PoX) for highest security
- Role-based authorization strictly controlled by the courier-registry contract
- Use of Gaia for off-chain data reduces costs while maintaining privacy and data integrity

## Future Enhancements

- DAO-based governance upgrade for community voting on fee structures
- Cross-chain bridging with Bitcoin L2 protocols for sBTC payments
- Advanced data indexing via Hiro GraphQL API for courier analytics
- Oracle integration for real-time traffic data and dynamic pricing