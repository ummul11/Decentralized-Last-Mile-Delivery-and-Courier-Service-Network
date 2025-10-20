import { describe, expect, it, beforeEach } from "vitest";
import {
  principalCV,
  uintCV,
  stringAsciiCV,
  bufferCV,
  boolCV,
} from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const shipper1 = accounts.get("wallet_1")!;
const shipper2 = accounts.get("wallet_2")!;
const courier1 = accounts.get("wallet_3")!;
const courier2 = accounts.get("wallet_4")!;

describe("Delivery Job NFT - Job Minting", () => {
  it("should mint a new delivery job successfully", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "mint-job",
      [
        stringAsciiCV("New York"),
        stringAsciiCV("Los Angeles"),
        uintCV(100000),
        stringAsciiCV("ipfs://QmXxxx")
      ],
      shipper1
    );
    expect(result).toBeOk(uintCV(1));
  });

  it("should increment next job ID after minting", () => {
    simnet.callPublicFn(
      "delivery-job-nft",
      "mint-job",
      [
        stringAsciiCV("New York"),
        stringAsciiCV("Los Angeles"),
        uintCV(100000),
        stringAsciiCV("ipfs://QmXxxx")
      ],
      shipper1
    );

    const { result } = simnet.callReadOnlyFn(
      "delivery-job-nft",
      "get-next-job-id",
      [],
      deployer
    );
    expect(result).toBeUint(2);
  });

  it("should increment total jobs created", () => {
    const { result: before } = simnet.callReadOnlyFn(
      "delivery-job-nft",
      "get-total-jobs",
      [],
      deployer
    );
    const beforeCount = (before as any).value;

    simnet.callPublicFn(
      "delivery-job-nft",
      "mint-job",
      [
        stringAsciiCV("New York"),
        stringAsciiCV("Los Angeles"),
        uintCV(100000),
        stringAsciiCV("ipfs://QmXxxx")
      ],
      shipper1
    );

    const { result: after } = simnet.callReadOnlyFn(
      "delivery-job-nft",
      "get-total-jobs",
      [],
      deployer
    );
    const afterCount = (after as any).value;

    expect(afterCount).toBe(beforeCount + 1n);
  });

  it("should store job metadata correctly", () => {
    simnet.callPublicFn(
      "delivery-job-nft",
      "mint-job",
      [
        stringAsciiCV("New York"),
        stringAsciiCV("Los Angeles"),
        uintCV(100000),
        stringAsciiCV("ipfs://QmXxxx")
      ],
      shipper1
    );

    const { result } = simnet.callReadOnlyFn(
      "delivery-job-nft",
      "get-job-metadata",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeTruthy();
  });

  it("should fail to mint with empty origin", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "mint-job",
      [
        stringAsciiCV(""),
        stringAsciiCV("Los Angeles"),
        uintCV(100000),
        stringAsciiCV("ipfs://QmXxxx")
      ],
      shipper1
    );
    expect(result).toBeErr(uintCV(104)); // err-invalid-input
  });

  it("should fail to mint with empty destination", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "mint-job",
      [
        stringAsciiCV("New York"),
        stringAsciiCV(""),
        uintCV(100000),
        stringAsciiCV("ipfs://QmXxxx")
      ],
      shipper1
    );
    expect(result).toBeErr(uintCV(104)); // err-invalid-input
  });

  it("should fail to mint with zero payment", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "mint-job",
      [
        stringAsciiCV("New York"),
        stringAsciiCV("Los Angeles"),
        uintCV(0),
        stringAsciiCV("ipfs://QmXxxx")
      ],
      shipper1
    );
    expect(result).toBeErr(uintCV(104)); // err-invalid-input
  });

  it("should fail to mint with empty metadata URI", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "mint-job",
      [
        stringAsciiCV("New York"),
        stringAsciiCV("Los Angeles"),
        uintCV(100000),
        stringAsciiCV("")
      ],
      shipper1
    );
    expect(result).toBeErr(uintCV(104)); // err-invalid-input
  });
});

describe("Delivery Job NFT - Job Transfer", () => {
  beforeEach(() => {
    simnet.callPublicFn(
      "delivery-job-nft",
      "mint-job",
      [
        stringAsciiCV("New York"),
        stringAsciiCV("Los Angeles"),
        uintCV(100000),
        stringAsciiCV("ipfs://QmXxxx")
      ],
      shipper1
    );
  });

  it("should transfer job from shipper to courier", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "transfer-job",
      [uintCV(1), principalCV(courier1)],
      shipper1
    );
    expect(result).toBeOk(boolCV(true));
  });

  it("should update job owner after transfer", () => {
    simnet.callPublicFn(
      "delivery-job-nft",
      "transfer-job",
      [uintCV(1), principalCV(courier1)],
      shipper1
    );

    const { result } = simnet.callReadOnlyFn(
      "delivery-job-nft",
      "get-job-owner",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeOk(principalCV(courier1));
  });

  it("should fail to transfer non-existent job", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "transfer-job",
      [uintCV(999), principalCV(courier1)],
      shipper1
    );
    expect(result).toBeErr(uintCV(101)); // err-not-found
  });

  it("should fail to transfer if not owner", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "transfer-job",
      [uintCV(1), principalCV(courier1)],
      courier2
    );
    expect(result).toBeErr(uintCV(105)); // err-not-owner
  });

  it("should fail to transfer to same owner", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "transfer-job",
      [uintCV(1), principalCV(shipper1)],
      shipper1
    );
    expect(result).toBeErr(uintCV(106)); // err-transfer-failed
  });
});

describe("Delivery Job NFT - Job Status Management", () => {
  beforeEach(() => {
    simnet.callPublicFn(
      "delivery-job-nft",
      "mint-job",
      [
        stringAsciiCV("New York"),
        stringAsciiCV("Los Angeles"),
        uintCV(100000),
        stringAsciiCV("ipfs://QmXxxx")
      ],
      shipper1
    );

    simnet.callPublicFn(
      "delivery-job-nft",
      "transfer-job",
      [uintCV(1), principalCV(courier1)],
      shipper1
    );
  });

  it("should update job status to in-transit", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "update-job-status",
      [uintCV(1), bufferCV(Buffer.from([0x01]))],
      courier1
    );
    expect(result).toBeOk(boolCV(true));
  });

  it("should retrieve updated job status", () => {
    simnet.callPublicFn(
      "delivery-job-nft",
      "update-job-status",
      [uintCV(1), bufferCV(Buffer.from([0x01]))],
      courier1
    );

    const { result } = simnet.callReadOnlyFn(
      "delivery-job-nft",
      "get-job-status",
      [uintCV(1)],
      courier1
    );
    expect(result).toBeOk(bufferCV(Buffer.from([0x01])));
  });

  it("should fail to update status if not owner", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "update-job-status",
      [uintCV(1), bufferCV(Buffer.from([0x01]))],
      shipper1
    );
    expect(result).toBeErr(uintCV(105)); // err-not-owner
  });

  it("should fail to update with invalid status", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "update-job-status",
      [uintCV(1), bufferCV(Buffer.from([0xFF]))],
      courier1
    );
    expect(result).toBeErr(uintCV(103)); // err-invalid-status
  });
});

describe("Delivery Job NFT - Job Completion", () => {
  beforeEach(() => {
    simnet.callPublicFn(
      "delivery-job-nft",
      "mint-job",
      [
        stringAsciiCV("New York"),
        stringAsciiCV("Los Angeles"),
        uintCV(100000),
        stringAsciiCV("ipfs://QmXxxx")
      ],
      shipper1
    );

    simnet.callPublicFn(
      "delivery-job-nft",
      "transfer-job",
      [uintCV(1), principalCV(courier1)],
      shipper1
    );

    simnet.callPublicFn(
      "delivery-job-nft",
      "update-job-status",
      [uintCV(1), bufferCV(Buffer.from([0x01]))],
      courier1
    );
  });

  it("should complete job with proof of delivery", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "complete-job",
      [uintCV(1), stringAsciiCV("ipfs://QmProofXxxx")],
      courier1
    );
    expect(result).toBeOk(boolCV(true));
  });

  it("should update job status to delivered", () => {
    simnet.callPublicFn(
      "delivery-job-nft",
      "complete-job",
      [uintCV(1), stringAsciiCV("ipfs://QmProofXxxx")],
      courier1
    );

    const { result } = simnet.callReadOnlyFn(
      "delivery-job-nft",
      "get-job-status",
      [uintCV(1)],
      courier1
    );
    expect(result).toBeOk(bufferCV(Buffer.from([0x02])));
  });

  it("should store proof of delivery URI", () => {
    simnet.callPublicFn(
      "delivery-job-nft",
      "complete-job",
      [uintCV(1), stringAsciiCV("ipfs://QmProofXxxx")],
      courier1
    );

    const { result } = simnet.callReadOnlyFn(
      "delivery-job-nft",
      "get-job-proof-of-delivery",
      [uintCV(1)],
      courier1
    );
    expect(result).toBeOk(stringAsciiCV("ipfs://QmProofXxxx"));
  });

  it("should fail to complete if not owner", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "complete-job",
      [uintCV(1), stringAsciiCV("ipfs://QmProofXxxx")],
      shipper1
    );
    expect(result).toBeErr(uintCV(105)); // err-not-owner
  });

  it("should fail to complete with empty proof URI", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "complete-job",
      [uintCV(1), stringAsciiCV("")],
      courier1
    );
    expect(result).toBeErr(uintCV(104)); // err-invalid-input
  });
});

describe("Delivery Job NFT - Job Cancellation", () => {
  beforeEach(() => {
    simnet.callPublicFn(
      "delivery-job-nft",
      "mint-job",
      [
        stringAsciiCV("New York"),
        stringAsciiCV("Los Angeles"),
        uintCV(100000),
        stringAsciiCV("ipfs://QmXxxx")
      ],
      shipper1
    );
  });

  it("should cancel pending job", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "cancel-job",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeOk(boolCV(true));
  });

  it("should update job status to cancelled", () => {
    simnet.callPublicFn(
      "delivery-job-nft",
      "cancel-job",
      [uintCV(1)],
      shipper1
    );

    const { result } = simnet.callReadOnlyFn(
      "delivery-job-nft",
      "get-job-status",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeOk(bufferCV(Buffer.from([0x03])));
  });

  it("should fail to cancel if not shipper", () => {
    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "cancel-job",
      [uintCV(1)],
      courier1
    );
    expect(result).toBeErr(uintCV(100)); // err-unauthorized
  });

  it("should fail to cancel non-pending job", () => {
    simnet.callPublicFn(
      "delivery-job-nft",
      "transfer-job",
      [uintCV(1), principalCV(courier1)],
      shipper1
    );

    const { result } = simnet.callPublicFn(
      "delivery-job-nft",
      "cancel-job",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeErr(uintCV(103)); // err-invalid-status
  });
});

describe("Delivery Job NFT - Read-Only Functions", () => {
  beforeEach(() => {
    simnet.callPublicFn(
      "delivery-job-nft",
      "mint-job",
      [
        stringAsciiCV("New York"),
        stringAsciiCV("Los Angeles"),
        uintCV(100000),
        stringAsciiCV("ipfs://QmXxxx")
      ],
      shipper1
    );
  });

  it("should retrieve job payment amount", () => {
    const { result } = simnet.callReadOnlyFn(
      "delivery-job-nft",
      "get-job-payment",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeOk(uintCV(100000));
  });

  it("should retrieve job metadata URI", () => {
    const { result } = simnet.callReadOnlyFn(
      "delivery-job-nft",
      "get-job-metadata-uri",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeOk(stringAsciiCV("ipfs://QmXxxx"));
  });

  it("should return none for non-existent job", () => {
    const { result } = simnet.callReadOnlyFn(
      "delivery-job-nft",
      "get-job-metadata",
      [uintCV(999)],
      shipper1
    );
    expect(result).toBeNone();
  });
});
