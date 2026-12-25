package com.wms.huashulin3d.auth;

import java.time.LocalDateTime;

public class UserView {

    private String userName;
    private String userId;
    private String character;
    private LocalDateTime createDate;

    public static UserView from(UserAccount userAccount) {
        if (userAccount == null) {
            return null;
        }

        UserView userView = new UserView();
        userView.userName = userAccount.getUserName();
        userView.userId = userAccount.getUserId();
        userView.character = userAccount.getCharacter();
        userView.createDate = userAccount.getCreateDate();
        return userView;
    }

    public String getUserName() {
        return userName;
    }

    public String getUserId() {
        return userId;
    }

    public String getCharacter() {
        return character;
    }

    public LocalDateTime getCreateDate() {
        return createDate;
    }
}
