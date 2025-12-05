pragma solidity ^0.8.24;

import { FHE, euint32, ebool } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract RctFhe is SepoliaConfig {
    using FHE for euint32;
    using FHE for ebool;

    error NotOwner();
    error NotProvider();
    error Paused();
    error CooldownActive();
    error BatchClosedOrDoesNotExist();
    error BatchNotClosed();
    error InvalidCooldown();
    error ReplayDetected();
    error StateMismatch();
    error DecryptionFailed();

    event ProviderAdded(address indexed provider);
    event ProviderRemoved(address indexed provider);
    event Paused(address indexed account);
    event Unpaused(address indexed account);
    event CooldownSet(uint256 oldCooldown, uint256 newCooldown);
    event BatchOpened(uint256 indexed batchId);
    event BatchClosed(uint256 indexed batchId);
    event ParticipantDataSubmitted(address indexed participant, uint256 indexed batchId, bytes32 encryptedGroupId, bytes32 encryptedData);
    event DecryptionRequested(uint256 indexed requestId, uint256 indexed batchId);
    event DecryptionCompleted(uint256 indexed requestId, uint256 indexed batchId, uint256 controlGroupCount, uint32 controlGroupSum, uint32 treatmentGroupCount, uint32 treatmentGroupSum);

    struct DecryptionContext {
        uint256 batchId;
        bytes32 stateHash;
        bool processed;
    }

    struct Batch {
        bool exists;
        bool closed;
        uint256 participantCount;
    }

    struct BatchStats {
        euint32 controlGroupSum;
        euint32 treatmentGroupSum;
        euint32 controlGroupCount;
        euint32 treatmentGroupCount;
    }

    mapping(address => bool) public isProvider;
    mapping(address => uint256) public lastSubmissionTime;
    mapping(address => uint256) public lastDecryptionRequestTime;
    mapping(uint256 => Batch) public batches;
    mapping(uint256 => mapping(address => bool)) public hasParticipatedInBatch;
    mapping(uint256 => BatchStats) public batchStats;
    mapping(uint256 => DecryptionContext) public decryptionContexts;

    address public owner;
    bool public paused;
    uint256 public cooldownSeconds;

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyProvider() {
        if (!isProvider[msg.sender]) revert NotProvider();
        _;
    }

    modifier whenNotPaused() {
        if (paused) revert Paused();
        _;
    }

    modifier checkSubmissionCooldown(address participant) {
        if (block.timestamp < lastSubmissionTime[participant] + cooldownSeconds) {
            revert CooldownActive();
        }
        _;
    }

    modifier checkDecryptionCooldown() {
        if (block.timestamp < lastDecryptionRequestTime[msg.sender] + cooldownSeconds) {
            revert CooldownActive();
        }
        _;
    }

    constructor() {
        owner = msg.sender;
        cooldownSeconds = 60; // Default cooldown of 60 seconds
        FHE.init();
    }

    function addProvider(address provider) external onlyOwner {
        if (!isProvider[provider]) {
            isProvider[provider] = true;
            emit ProviderAdded(provider);
        }
    }

    function removeProvider(address provider) external onlyOwner {
        if (isProvider[provider]) {
            isProvider[provider] = false;
            emit ProviderRemoved(provider);
        }
    }

    function pause() external onlyOwner whenNotPaused {
        paused = true;
        emit Paused(msg.sender);
    }

    function unpause() external onlyOwner {
        paused = false;
        emit Unpaused(msg.sender);
    }

    function setCooldownSeconds(uint256 newCooldownSeconds) external onlyOwner {
        if (newCooldownSeconds == 0) revert InvalidCooldown();
        uint256 oldCooldown = cooldownSeconds;
        cooldownSeconds = newCooldownSeconds;
        emit CooldownSet(oldCooldown, newCooldownSeconds);
    }

    function openBatch() external onlyOwner whenNotPaused {
        uint256 batchId = batches.length; // New batchId is current length
        batches[batchId] = Batch({ exists: true, closed: false, participantCount: 0 });
        emit BatchOpened(batchId);
    }

    function closeBatch(uint256 batchId) external onlyOwner whenNotPaused {
        if (batchId >= batches.length || !batches[batchId].exists) revert BatchClosedOrDoesNotExist();
        if (batches[batchId].closed) revert BatchClosedOrDoesNotExist();
        batches[batchId].closed = true;
        emit BatchClosed(batchId);
    }

    function submitParticipantData(
        uint256 batchId,
        euint32 encryptedGroupId, // 0 for control, 1 for treatment
        euint32 encryptedData
    ) external onlyProvider whenNotPaused checkSubmissionCooldown(msg.sender) {
        if (batchId >= batches.length || !batches[batchId].exists || batches[batchId].closed) {
            revert BatchClosedOrDoesNotExist();
        }
        if (hasParticipatedInBatch[batchId][msg.sender]) {
            revert("Participant already submitted data for this batch");
        }

        hasParticipatedInBatch[batchId][msg.sender] = true;
        batches[batchId].participantCount++;
        lastSubmissionTime[msg.sender] = block.timestamp;

        // Initialize encrypted data if needed
        encryptedGroupId._initIfNeeded();
        encryptedData._initIfNeeded();

        // Update batch statistics
        // Check if groupId is 0 (control)
        ebool isControl = encryptedGroupId.eq(FHE.asEuint32(0));
        // Check if groupId is 1 (treatment)
        ebool isTreatment = encryptedGroupId.eq(FHE.asEuint32(1));

        // Add data to control group sum if it's control
        batchStats[batchId].controlGroupSum = batchStats[batchId].controlGroupSum.add(
            encryptedData.mul(isControl.toEuint32())
        );
        // Add data to treatment group sum if it's treatment
        batchStats[batchId].treatmentGroupSum = batchStats[batchId].treatmentGroupSum.add(
            encryptedData.mul(isTreatment.toEuint32())
        );

        // Increment count for control group if it's control
        batchStats[batchId].controlGroupCount = batchStats[batchId].controlGroupCount.add(isControl.toEuint32());
        // Increment count for treatment group if it's treatment
        batchStats[batchId].treatmentGroupCount = batchStats[batchId].treatmentGroupCount.add(isTreatment.toEuint32());

        emit ParticipantDataSubmitted(msg.sender, batchId, encryptedGroupId.toBytes32(), encryptedData.toBytes32());
    }

    function requestBatchStatsDecryption(uint256 batchId) external onlyOwner whenNotPaused checkDecryptionCooldown {
        if (batchId >= batches.length || !batches[batchId].exists || !batches[batchId].closed) {
            revert BatchNotClosed();
        }

        // 1. Prepare Ciphertexts
        euint32[] memory ctsArray = new euint32[](4);
        ctsArray[0] = batchStats[batchId].controlGroupSum;
        ctsArray[1] = batchStats[batchId].controlGroupCount;
        ctsArray[2] = batchStats[batchId].treatmentGroupSum;
        ctsArray[3] = batchStats[batchId].treatmentGroupCount;

        bytes32[] memory cts = new bytes32[](4);
        for (uint i = 0; i < 4; i++) {
            cts[i] = ctsArray[i].toBytes32();
        }

        // 2. Compute State Hash
        bytes32 stateHash = keccak256(abi.encode(cts, address(this)));

        // 3. Request Decryption
        uint256 requestId = FHE.requestDecryption(cts, this.myCallback.selector);

        // 4. Store Context
        decryptionContexts[requestId] = DecryptionContext({ batchId: batchId, stateHash: stateHash, processed: false });
        lastDecryptionRequestTime[msg.sender] = block.timestamp;

        emit DecryptionRequested(requestId, batchId);
    }

    // 5. Implement Callback
    function myCallback(uint256 requestId, bytes memory cleartexts, bytes memory proof) public {
        // a. Replay Guard
        if (decryptionContexts[requestId].processed) {
            revert ReplayDetected();
        }

        // b. State Verification
        // Rebuild cts array from current contract storage in the exact same order
        uint256 batchId = decryptionContexts[requestId].batchId;
        euint32[] memory ctsArray = new euint32[](4);
        ctsArray[0] = batchStats[batchId].controlGroupSum;
        ctsArray[1] = batchStats[batchId].controlGroupCount;
        ctsArray[2] = batchStats[batchId].treatmentGroupSum;
        ctsArray[3] = batchStats[batchId].treatmentGroupCount;

        bytes32[] memory currentCts = new bytes32[](4);
        for (uint i = 0; i < 4; i++) {
            currentCts[i] = ctsArray[i].toBytes32();
        }
        bytes32 currentHash = keccak256(abi.encode(currentCts, address(this)));

        if (currentHash != decryptionContexts[requestId].stateHash) {
            revert StateMismatch();
        }

        // c. Proof Verification
        if (!FHE.checkSignatures(requestId, cleartexts, proof)) {
            revert DecryptionFailed();
        }

        // d. Decode & Finalize
        // Cleartexts are expected in the same order: controlSum, controlCount, treatmentSum, treatmentCount
        // Each is a uint32
        uint256 offset = 0;
        uint32 controlGroupSum = abi.decode(abi.encodePacked(cleartexts[offset:offset+32]), (uint32));
        offset += 32;
        uint32 controlGroupCount = abi.decode(abi.encodePacked(cleartexts[offset:offset+32]), (uint32));
        offset += 32;
        uint32 treatmentGroupSum = abi.decode(abi.encodePacked(cleartexts[offset:offset+32]), (uint32));
        offset += 32;
        uint32 treatmentGroupCount = abi.decode(abi.encodePacked(cleartexts[offset:offset+32]), (uint32));

        decryptionContexts[requestId].processed = true;
        emit DecryptionCompleted(requestId, batchId, controlGroupCount, controlGroupSum, treatmentGroupCount, treatmentGroupSum);
    }

    // Internal helper functions
    function _hashCiphertexts(bytes32[] memory cts) internal view returns (bytes32) {
        return keccak256(abi.encode(cts, address(this)));
    }

    function _initIfNeeded(euint32 v) internal {
        if (!v.isInitialized()) {
            v.init();
        }
    }

    function _initIfNeeded(ebool b) internal {
        if (!b.isInitialized()) {
            b.init();
        }
    }

    function _requireInitialized(euint32 v) internal pure {
        if (!v.isInitialized()) {
            revert("euint32 not initialized");
        }
    }

    function _requireInitialized(ebool b) internal pure {
        if (!b.isInitialized()) {
            revert("ebool not initialized");
        }
    }
}