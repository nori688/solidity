// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

contract ItemCombo is ERC721URIStorage, Ownable, ReentrancyGuard {
    using Counters for Counters.Counter;
    Counters.Counter private _tokenIdCounter;

    // Gas cost for combination
    uint256 public combinationGasCost = 0.001 ether; // 0.001 ETH per combination
    
    // Mapping to track owned items
    mapping(address => mapping(uint256 => bool)) public ownedItems;
    
    // Mapping to track combinations that have been made
    mapping(uint256 => mapping(uint256 => bool)) public combinationUsed;
    
    // Events
    event ItemMinted(address indexed to, uint256 indexed tokenId);
    event ItemsCombined(address indexed owner, uint256 item1, uint256 item2, uint256 newItem);
    
    constructor() ERC721("ItemCombo", "ITC") {
        // Mint initial items for the contract owner
        _mintInitialItems();
    }
    
    function _mintInitialItems() internal onlyOwner {
        // Mint basic elements (Fire, Water, Earth, Air)
        _mintItem(msg.sender, 1, "https://api.example.com/metadata/1");
        _mintItem(msg.sender, 2, "https://api.example.com/metadata/2");
        _mintItem(msg.sender, 3, "https://api.example.com/metadata/3");
        _mintItem(msg.sender, 4, "https://api.example.com/metadata/4");
    }
    
    function _mintItem(address to, uint256 tokenId, string memory tokenURI) internal {
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, tokenURI);
        ownedItems[to][tokenId] = true;
        emit ItemMinted(to, tokenId);
    }
    
    function mintItem(uint256 tokenId, string memory tokenURI) external payable nonReentrant {
        require(msg.value >= 0.0001 ether, "Insufficient payment for minting");
        require(!ownedItems[msg.sender][tokenId], "Item already owned");
        
        _mintItem(msg.sender, tokenId, tokenURI);
        
        // Refund excess payment using call instead of transfer
        if (msg.value > 0.0001 ether) {
            uint256 refund = msg.value - 0.0001 ether;
            (bool success, ) = payable(msg.sender).call{value: refund}("");
            require(success, "Refund failed");
        }
    }
    
    function combineItems(uint256 item1, uint256 item2, uint256 newItem, string memory newTokenURI) external payable nonReentrant {
        require(msg.value >= combinationGasCost, "Insufficient gas payment");
        require(ownedItems[msg.sender][item1], "You don't own item1");
        require(ownedItems[msg.sender][item2], "You don't own item2");
        require(!ownedItems[msg.sender][newItem], "You already own the new item");
        // Use symmetric check: only one direction needs to be marked
        uint256 minItem = item1 < item2 ? item1 : item2;
        uint256 maxItem = item1 < item2 ? item2 : item1;
        require(!combinationUsed[minItem][maxItem], "This combination was already used");
        
        // Mark combination as used (only in one direction to prevent race condition)
        combinationUsed[minItem][maxItem] = true;
        
        // Mint the new item
        _mintItem(msg.sender, newItem, newTokenURI);
        
        emit ItemsCombined(msg.sender, item1, item2, newItem);
        
        // Refund excess payment using call instead of transfer
        if (msg.value > combinationGasCost) {
            uint256 refund = msg.value - combinationGasCost;
            (bool success, ) = payable(msg.sender).call{value: refund}("");
            require(success, "Refund failed");
        }
    }
    
    function transferItem(address to, uint256 tokenId) external nonReentrant {
        require(to != address(0), "Cannot transfer to zero address");
        require(ownedItems[msg.sender][tokenId], "You don't own this item");
        require(ownerOf(tokenId) == msg.sender, "Not the token owner");
        
        // Update ownership mappings
        ownedItems[msg.sender][tokenId] = false;
        ownedItems[to][tokenId] = true;
        
        // Transfer the token
        _transfer(msg.sender, to, tokenId);
    }
    
    function getOwnedItems(address owner) external view returns (uint256[] memory) {
        uint256 count = 0;
        uint256 currentTokenId = 1;
        
        // Count owned items (simplified - in production, use a more efficient method)
        while (currentTokenId <= 100) { // Assuming max 100 items for demo
            if (ownedItems[owner][currentTokenId]) {
                count++;
            }
            currentTokenId++;
        }
        
        uint256[] memory items = new uint256[](count);
        uint256 index = 0;
        currentTokenId = 1;
        
        while (currentTokenId <= 100) {
            if (ownedItems[owner][currentTokenId]) {
                items[index] = currentTokenId;
                index++;
            }
            currentTokenId++;
        }
        
        return items;
    }
    
    function setCombinationGasCost(uint256 newCost) external onlyOwner {
        combinationGasCost = newCost;
    }
    
    function withdraw() external onlyOwner nonReentrant {
        uint256 balance = address(this).balance;
        if (balance > 0) {
            (bool success, ) = payable(owner()).call{value: balance}("");
            require(success, "Withdraw failed");
        }
    }
    
    // The following functions are overrides required by Solidity.
    
    function _beforeTokenTransfer(
        address from,
        address to,
        uint256 tokenId,
        uint256 batchSize
    ) internal override {
        super._beforeTokenTransfer(from, to, tokenId, batchSize);
    }
    
    function _burn(uint256 tokenId) internal override(ERC721URIStorage) {
        super._burn(tokenId);
    }
    
    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }
    
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
