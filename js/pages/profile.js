import { getCurrentUser, isAuthenticated, logout, updateUser } from '../auth.js';
import { profileAPI, storageAPI, userAPI } from '../api.js';

var pageContainer = null;

export function render(container) {
  pageContainer = container;

  if (!isAuthenticated()) {
    container.innerHTML = '<div class="page"><h2>Please Login</h2></div>';
    return;
  }

  var userData = getCurrentUser();
  var userName = userData.nickname || userData.username;
  var avatarUrl = userData.avatar_url || 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + userData.username;

  var html = '<div class="page profile-page">';
  html += '<div class="profile-card">';
  html += '<div class="profile-header-strip">';
  html += '<span class="stamp-date">PLAYER ID</span>';
  html += '<span class="profile-num"># ' + userData.id + '</span>';
  html += '</div>';
  html += '<div class="profile-avatar-wrapper">';
  html += '<div class="profile-avatar">';
  html += '<img id="user-avatar-img" src="' + avatarUrl + '" alt="avatar">';
  html += '</div>';
  html += '</div>';
  html += '<input type="file" id="avatar-file-input" accept="image/*" style="display:none;">';
  html += '<h2 class="profile-nickname">' + userName + '</h2>';
  html += '<div class="profile-actions">';
  html += '<button class="profile-btn edit-btn">Edit Nickname</button>';
  html += '<button class="profile-btn logout-btn">Logout</button>';
  html += '</div>';
  html += '</div>';
  html += '</div>';

  container.innerHTML = html;

  var avatarWrapper = container.querySelector('.profile-avatar-wrapper');
  var avatarFileInput = container.querySelector('#avatar-file-input');
  var editBtn = container.querySelector('.edit-btn');
  var logoutBtn = container.querySelector('.logout-btn');

  if (avatarWrapper && avatarFileInput) {
    avatarWrapper.addEventListener('click', function() {
      avatarFileInput.click();
    });
    avatarFileInput.addEventListener('change', function(e) {
      var file = e.target.files ? e.target.files[0] : null;
      if (file) {
        handleAvatarUpload(file);
        e.target.value = '';
      }
    });
  }

  if (editBtn) {
    editBtn.addEventListener('click', editNickname);
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', handleLogout);
  }
}

function handleAvatarUpload(file) {
  var loggedInUser = getCurrentUser();
  if (!loggedInUser) {
    alert('User not logged in');
    return;
  }

  var maxSize = 5 * 1024 * 1024;
  if (file.size > maxSize) {
    alert('File size cannot exceed 5MB');
    return;
  }

  var allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    alert('Only JPG, PNG, GIF, WebP formats are supported');
    return;
  }

  storageAPI.uploadAvatar(loggedInUser.id, file).then(function(uploadResult) {
    if (uploadResult.error) {
      alert('Upload failed: ' + uploadResult.error.message);
      return;
    }

    var urlResult = storageAPI.getAvatarUrl(uploadResult.path);
    var avatarUrl = urlResult.data?.publicUrl;

    if (!avatarUrl) {
      alert('Cannot get avatar URL');
      return;
    }

    userAPI.update(loggedInUser.id, { avatar_url: avatarUrl }).then(function() {
      profileAPI.update(loggedInUser.id, { avatar_url: avatarUrl }).then(function() {
        updateUser({ avatar_url: avatarUrl });

        var avatarImg = document.getElementById('user-avatar-img');
        if (avatarImg) {
          avatarImg.src = avatarUrl;
        }

        alert('Avatar uploaded successfully!');
      });
    });
  }).catch(function(error) {
    alert('Upload failed: ' + error.message);
  });
}

function editNickname() {
  var loggedInUser = getCurrentUser();
  if (!loggedInUser) return;

  var newNickname = prompt('Enter new nickname:', loggedInUser.nickname || loggedInUser.username);
  if (!newNickname || !newNickname.trim()) return;

  userAPI.update(loggedInUser.id, { nickname: newNickname.trim() }).then(function() {
    updateUser({ nickname: newNickname.trim() });
    var nicknameElement = document.querySelector('.profile-nickname');
    if (nicknameElement) nicknameElement.textContent = newNickname.trim();
    alert('Nickname updated!');
  }).catch(function() {
    alert('Update failed');
  });
}

function handleLogout() {
  if (confirm('Are you sure you want to logout?')) {
    logout();
    window.location.hash = '/login';
  }
}

export function cleanup() {
  if (pageContainer) pageContainer.innerHTML = '';
}

export function getStatus() { return {}; }
export default { render, cleanup, getStatus };